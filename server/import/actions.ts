"use server";

import { db } from "@/db/client";
import {
  driveConnections,
  importFiles,
  importJobs,
  properties,
  propertyImages,
  propertyImportDraftImages,
  propertyImportDrafts,
} from "@/db/schema";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentUser } from "@/server/auth";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { checkDuplicates, DuplicateMatch } from "./deduplication";
import {
  classifyImageCategory,
  consolidateExtractedData,
  extractFromPdf,
  extractFromSpreadsheet,
  ExtractedPropertyData,
  parseBrlToCents,
  slugify,
} from "./extractor";
import {
  DEFAULT_ROOT_FOLDER_ID,
  downloadDriveFileBuffer,
  getActiveDriveConnection,
  listDriveFolderContents,
} from "./google-drive";

// ---------------------------------------------------------------- OVERVIEW & METRICS

export type ImportOverview = {
  connection: {
    connected: boolean;
    email: string | null;
    rootFolderId: string;
    updatedAt: Date | null;
  };
  metrics: {
    totalFiles: number;
    newFiles: number;
    processedFiles: number;
    draftsPendingReview: number;
    draftsWithIssues: number;
    draftsApproved: number;
    draftsImported: number;
  };
};

export async function getImportOverview(): Promise<ImportOverview> {
  const connection = await getActiveDriveConnection();

  const [filesStats] = await db
    .select({
      total: sql<number>`count(*)`,
      newCount: sql<number>`count(*) filter (where ${importFiles.status} = 'novo')`,
      processedCount: sql<number>`count(*) filter (where ${importFiles.status} = 'processado')`,
    })
    .from(importFiles);

  const [draftsStats] = await db
    .select({
      pendingReview: sql<number>`count(*) filter (where ${propertyImportDrafts.status} = 'aguardando_revisao')`,
      withIssues: sql<number>`count(*) filter (where ${propertyImportDrafts.status} = 'com_pendencias')`,
      approved: sql<number>`count(*) filter (where ${propertyImportDrafts.status} = 'aprovado')`,
      imported: sql<number>`count(*) filter (where ${propertyImportDrafts.status} = 'importado')`,
    })
    .from(propertyImportDrafts);

  return {
    connection: {
      connected: !!connection && !!connection.refreshToken,
      email: connection?.accountEmail || null,
      rootFolderId: connection?.rootFolderId || DEFAULT_ROOT_FOLDER_ID,
      updatedAt: connection?.updatedAt || null,
    },
    metrics: {
      totalFiles: Number(filesStats?.total || 0),
      newFiles: Number(filesStats?.newCount || 0),
      processedFiles: Number(filesStats?.processedCount || 0),
      draftsPendingReview: Number(draftsStats?.pendingReview || 0),
      draftsWithIssues: Number(draftsStats?.withIssues || 0),
      draftsApproved: Number(draftsStats?.approved || 0),
      draftsImported: Number(draftsStats?.imported || 0),
    },
  };
}

// ---------------------------------------------------------------- SINCRONIZAÇÃO E PROCESSAMENTO

export async function syncDriveFolderAction(
  targetFolderId: string = DEFAULT_ROOT_FOLDER_ID
): Promise<{ success: boolean; message: string; filesFound?: number; draftsCreated?: number }> {
  const user = await getCurrentUser();
  if (!user || (!user.isMaster && !user.permissions.includes("import.sync") && user.role !== "admin")) {
    return { success: false, message: "Sem permissão para sincronizar o Google Drive." };
  }

  const connection = await getActiveDriveConnection();
  if (!connection || !connection.refreshToken) {
    return {
      success: false,
      message: "Google Drive não está conectado. Conecte sua conta antes de sincronizar.",
    };
  }

  // 1. Criar Job de sincronização
  const [job] = await db
    .insert(importJobs)
    .values({
      folderId: targetFolderId,
      status: "processando",
      startedAt: new Date(),
      createdBy: user.id,
    })
    .returning({ id: importJobs.id });

  try {
    // 2. Listar itens na pasta autorizada
    const rootItems = await listDriveFolderContents(targetFolderId);
    let totalFilesCount = 0;
    let draftsCreatedCount = 0;

    // Identificar subpastas (cada subpasta representa tipicamente um Empreendimento ou Imóvel)
    const subfolders = rootItems.filter((i) => i.isFolder);

    // Se houver arquivos na raiz, também processamos
    const rootFiles = rootItems.filter((i) => !i.isFolder);

    const propertyFoldersToProcess: Array<{ id: string; name: string }> = [
      ...subfolders.map((sf) => ({ id: sf.id, name: sf.name })),
    ];

    if (rootFiles.length > 0) {
      propertyFoldersToProcess.push({ id: targetFolderId, name: "Materiais Kenesis Raiz" });
    }

    // 3. Processar cada pasta de imóvel/empreendimento
    for (const folder of propertyFoldersToProcess) {
      const folderFiles =
        folder.id === targetFolderId ? rootFiles : await listDriveFolderContents(folder.id);

      if (folderFiles.length === 0) continue;
      totalFilesCount += folderFiles.length;

      const extractedSources: Array<{ name: string; data: Partial<ExtractedPropertyData> }> = [];
      const imageFiles: Array<{ id: string; name: string; mimeType: string }> = [];
      const sourceFileIds: string[] = [];

      for (const file of folderFiles) {
        if (file.isFolder) continue;
        sourceFileIds.push(file.id);

        // Registrar/atualizar no import_files
        await db
          .insert(importFiles)
          .values({
            driveFileId: file.id,
            driveParentId: folder.id,
            name: file.name,
            mimeType: file.mimeType,
            fileExtension: file.name.split(".").pop()?.toLowerCase() || null,
            sizeBytes: file.size || null,
            modifiedTime: file.modifiedTime ? new Date(file.modifiedTime) : null,
            md5Checksum: file.md5Checksum || null,
            webViewLink: file.webViewLink || null,
            status: "processando",
            jobId: job.id,
          })
          .onConflictDoUpdate({
            target: importFiles.driveFileId,
            set: {
              name: file.name,
              sizeBytes: file.size || null,
              modifiedTime: file.modifiedTime ? new Date(file.modifiedTime) : null,
              md5Checksum: file.md5Checksum || null,
              webViewLink: file.webViewLink || null,
              jobId: job.id,
              updatedAt: new Date(),
            },
          });

        // Identificar PDFs
        if (file.mimeType === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
          try {
            const buf = await downloadDriveFileBuffer(file.id);
            const pdfData = await extractFromPdf(buf);
            extractedSources.push({ name: file.name, data: pdfData });

            await db
              .update(importFiles)
              .set({
                status: "processado",
                extractedMetadata: JSON.stringify(pdfData),
                updatedAt: new Date(),
              })
              .where(eq(importFiles.driveFileId, file.id));
          } catch (e) {
            console.error(`Erro ao processar PDF ${file.name}:`, e);
            await db
              .update(importFiles)
              .set({ status: "erro", updatedAt: new Date() })
              .where(eq(importFiles.driveFileId, file.id));
          }
        }
        // Identificar Planilhas (XLSX, XLS, CSV)
        else if (
          file.mimeType.includes("spreadsheet") ||
          file.mimeType.includes("excel") ||
          /\.(xlsx|xls|csv)$/i.test(file.name)
        ) {
          try {
            const buf = await downloadDriveFileBuffer(file.id);
            const sheetData = extractFromSpreadsheet(buf);
            extractedSources.push({ name: file.name, data: sheetData });

            await db
              .update(importFiles)
              .set({
                status: "processado",
                extractedMetadata: JSON.stringify(sheetData),
                updatedAt: new Date(),
              })
              .where(eq(importFiles.driveFileId, file.id));
          } catch (e) {
            console.error(`Erro ao processar planilha ${file.name}:`, e);
            await db
              .update(importFiles)
              .set({ status: "erro", updatedAt: new Date() })
              .where(eq(importFiles.driveFileId, file.id));
          }
        }
        // Identificar Imagens
        else if (file.mimeType.startsWith("image/") || /\.(webp|jpg|jpeg|png)$/i.test(file.name)) {
          imageFiles.push({ id: file.id, name: file.name, mimeType: file.mimeType });
          await db
            .update(importFiles)
            .set({ status: "processado", updatedAt: new Date() })
            .where(eq(importFiles.driveFileId, file.id));
        } else {
          // Outros arquivos
          await db
            .update(importFiles)
            .set({ status: "ignorado", updatedAt: new Date() })
            .where(eq(importFiles.driveFileId, file.id));
        }
      }

      // 4. Consolidar dados e formar o rascunho
      const consolidated = consolidateExtractedData(folder.name, extractedSources);

      // Verificar duplicidades com banco oficial e outros rascunhos
      const duplicateMatches = await checkDuplicates({
        title: consolidated.title || folder.name,
        slug: consolidated.suggestedSlug,
        neighborhood: consolidated.neighborhood,
        developer: consolidated.developer,
        sourceFileIds,
      });

      const initialStatus =
        consolidated.missingFields.length > 0 ? "com_pendencias" : "aguardando_revisao";

      // Verificar se já existe rascunho criado para esta mesma pasta do Drive
      const [existingDraft] = await db
        .select({ id: propertyImportDrafts.id })
        .from(propertyImportDrafts)
        .where(eq(propertyImportDrafts.sourceFolderId, folder.id))
        .limit(1);

      let draftId: string;

      if (existingDraft) {
        draftId = existingDraft.id;
        await db
          .update(propertyImportDrafts)
          .set({
            title: consolidated.title || folder.name,
            suggestedSlug: consolidated.suggestedSlug || slugify(folder.name),
            propertyType: consolidated.propertyType || "apartamento",
            segment: consolidated.segment || null,
            purpose: consolidated.purpose || "venda",
            priceCents: consolidated.priceCents || null,
            priceLabel: consolidated.priceLabel || null,
            priceVisible: !!consolidated.priceCents,
            condoFeeCents: consolidated.condoFeeCents || null,
            iptuCents: consolidated.iptuCents || null,
            areaBuiltM2: consolidated.areaBuiltM2 || null,
            areasOptions: consolidated.areasOptions || null,
            bedrooms: consolidated.bedrooms || null,
            suites: consolidated.suites || null,
            bathrooms: consolidated.bathrooms || null,
            parkingSpaces: consolidated.parkingSpaces || null,
            neighborhood: consolidated.neighborhood || null,
            developer: consolidated.developer || null,
            features: consolidated.features || null,
            description: consolidated.description || null,
            missingFields: consolidated.missingFields,
            conflicts:
              Object.keys(consolidated.conflicts).length > 0
                ? JSON.stringify(consolidated.conflicts)
                : null,
            duplicateWarning:
              duplicateMatches.length > 0 ? JSON.stringify(duplicateMatches) : null,
            sourceFileIds,
            status: initialStatus,
            updatedAt: new Date(),
          })
          .where(eq(propertyImportDrafts.id, draftId));
      } else {
        const [created] = await db
          .insert(propertyImportDrafts)
          .values({
            title: consolidated.title || folder.name,
            suggestedSlug: consolidated.suggestedSlug || slugify(folder.name),
            propertyType: consolidated.propertyType || "apartamento",
            segment: consolidated.segment || null,
            purpose: consolidated.purpose || "venda",
            priceCents: consolidated.priceCents || null,
            priceLabel: consolidated.priceLabel || null,
            priceVisible: !!consolidated.priceCents,
            condoFeeCents: consolidated.condoFeeCents || null,
            iptuCents: consolidated.iptuCents || null,
            areaBuiltM2: consolidated.areaBuiltM2 || null,
            areasOptions: consolidated.areasOptions || null,
            bedrooms: consolidated.bedrooms || null,
            suites: consolidated.suites || null,
            bathrooms: consolidated.bathrooms || null,
            parkingSpaces: consolidated.parkingSpaces || null,
            neighborhood: consolidated.neighborhood || null,
            city: "Niterói",
            state: "RJ",
            developer: consolidated.developer || null,
            features: consolidated.features || null,
            description: consolidated.description || null,
            missingFields: consolidated.missingFields,
            conflicts:
              Object.keys(consolidated.conflicts).length > 0
                ? JSON.stringify(consolidated.conflicts)
                : null,
            duplicateWarning:
              duplicateMatches.length > 0 ? JSON.stringify(duplicateMatches) : null,
            sourceFolderId: folder.id,
            sourceFileIds,
            status: initialStatus,
          })
          .returning({ id: propertyImportDrafts.id });

        draftId = created.id;
        draftsCreatedCount++;
      }

      // 5. Vincular imagens ao rascunho
      if (imageFiles.length > 0) {
        for (let i = 0; i < imageFiles.length; i++) {
          const img = imageFiles[i];
          const category = classifyImageCategory(img.name, folder.name);

          // Verificar se já foi associada
          const [existingImg] = await db
            .select({ id: propertyImportDraftImages.id })
            .from(propertyImportDraftImages)
            .where(
              and(
                eq(propertyImportDraftImages.draftId, draftId),
                eq(propertyImportDraftImages.driveFileId, img.id)
              )
            )
            .limit(1);

          if (!existingImg) {
            await db.insert(propertyImportDraftImages).values({
              draftId,
              driveFileId: img.id,
              originalName: img.name,
              imageCategory: category,
              sortOrder: i,
              isCover: i === 0,
              selected: true,
            });
          }
        }
      }
    }

    // Finalizar Job
    await db
      .update(importJobs)
      .set({
        status: "concluido",
        totalFiles: totalFilesCount,
        processedFiles: totalFilesCount,
        finishedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(importJobs.id, job.id));

    revalidatePath("/admin/import");
    return {
      success: true,
      message: `Sincronização concluída com sucesso! ${totalFilesCount} arquivos analisados e ${draftsCreatedCount} rascunhos criados/atualizados.`,
      filesFound: totalFilesCount,
      draftsCreated: draftsCreatedCount,
    };
  } catch (err: any) {
    console.error("Erro na sincronização do Google Drive:", err);
    await db
      .update(importJobs)
      .set({
        status: "erro",
        logs: err.message || "Erro desconhecido",
        finishedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(importJobs.id, job.id));

    return {
      success: false,
      message: `Erro durante a sincronização: ${err.message || "Falha na comunicação com o Drive"}`,
    };
  }
}

// ---------------------------------------------------------------- GESTÃO DE RASCUNHOS

export type DraftListItem = {
  id: string;
  title: string;
  suggestedSlug: string;
  propertyType: string;
  neighborhood: string | null;
  developer: string | null;
  priceCents: number | null;
  priceLabel: string | null;
  status: string;
  imagesCount: number;
  missingFieldsCount: number;
  hasConflicts: boolean;
  hasDuplicateWarning: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export async function listDraftsAction(filters?: {
  status?: string;
  search?: string;
}): Promise<DraftListItem[]> {
  const conditions = [];

  if (filters?.status) {
    conditions.push(eq(propertyImportDrafts.status, filters.status as any));
  }
  if (filters?.search) {
    conditions.push(
      sql`(${propertyImportDrafts.title} ILIKE ${"%" + filters.search + "%"} OR ${propertyImportDrafts.suggestedSlug} ILIKE ${"%" + filters.search + "%"})`
    );
  }

  const rows = await db
    .select({
      id: propertyImportDrafts.id,
      title: propertyImportDrafts.title,
      suggestedSlug: propertyImportDrafts.suggestedSlug,
      propertyType: propertyImportDrafts.propertyType,
      neighborhood: propertyImportDrafts.neighborhood,
      developer: propertyImportDrafts.developer,
      priceCents: propertyImportDrafts.priceCents,
      priceLabel: propertyImportDrafts.priceLabel,
      status: propertyImportDrafts.status,
      missingFields: propertyImportDrafts.missingFields,
      conflicts: propertyImportDrafts.conflicts,
      duplicateWarning: propertyImportDrafts.duplicateWarning,
      createdAt: propertyImportDrafts.createdAt,
      updatedAt: propertyImportDrafts.updatedAt,
      imagesCount: sql<number>`(
        SELECT count(*) FROM ${propertyImportDraftImages}
        WHERE ${propertyImportDraftImages.draftId} = ${propertyImportDrafts.id}
      )`,
    })
    .from(propertyImportDrafts)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(propertyImportDrafts.updatedAt));

  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    suggestedSlug: r.suggestedSlug,
    propertyType: r.propertyType,
    neighborhood: r.neighborhood,
    developer: r.developer,
    priceCents: r.priceCents,
    priceLabel: r.priceLabel,
    status: r.status,
    imagesCount: Number(r.imagesCount || 0),
    missingFieldsCount: r.missingFields ? r.missingFields.length : 0,
    hasConflicts: !!r.conflicts && r.conflicts !== "{}",
    hasDuplicateWarning: !!r.duplicateWarning && r.duplicateWarning !== "[]",
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  }));
}

export type DraftDetail = {
  draft: typeof propertyImportDrafts.$inferSelect;
  images: Array<typeof propertyImportDraftImages.$inferSelect>;
  sourceFiles: Array<{ id: string; name: string; mimeType: string; webViewLink: string | null }>;
  parsedConflicts: Record<string, any> | null;
  parsedDuplicates: DuplicateMatch[];
};

export async function getDraftDetailAction(draftId: string): Promise<DraftDetail | null> {
  const [draft] = await db
    .select()
    .from(propertyImportDrafts)
    .where(eq(propertyImportDrafts.id, draftId))
    .limit(1);

  if (!draft) return null;

  const images = await db
    .select()
    .from(propertyImportDraftImages)
    .where(eq(propertyImportDraftImages.draftId, draftId))
    .orderBy(propertyImportDraftImages.sortOrder);

  let sourceFiles: Array<{ id: string; name: string; mimeType: string; webViewLink: string | null }> = [];
  if (draft.sourceFileIds && draft.sourceFileIds.length > 0) {
    sourceFiles = await db
      .select({
        id: importFiles.driveFileId,
        name: importFiles.name,
        mimeType: importFiles.mimeType,
        webViewLink: importFiles.webViewLink,
      })
      .from(importFiles)
      .where(inArray(importFiles.driveFileId, draft.sourceFileIds));
  }

  let parsedConflicts = null;
  if (draft.conflicts) {
    try {
      parsedConflicts = JSON.parse(draft.conflicts);
    } catch {
      parsedConflicts = null;
    }
  }

  let parsedDuplicates: DuplicateMatch[] = [];
  if (draft.duplicateWarning) {
    try {
      parsedDuplicates = JSON.parse(draft.duplicateWarning);
    } catch {
      parsedDuplicates = [];
    }
  }

  return {
    draft,
    images,
    sourceFiles,
    parsedConflicts,
    parsedDuplicates,
  };
}

export async function updateDraftAction(
  draftId: string,
  formData: FormData
): Promise<{ success?: boolean; error?: string }> {
  const user = await getCurrentUser();
  if (!user || (!user.isMaster && !user.permissions.includes("import.review") && user.role !== "admin")) {
    return { error: "Sem permissão para revisar rascunhos." };
  }

  try {
    const title = formData.get("title") as string;
    const suggestedSlug = slugify((formData.get("suggestedSlug") as string) || title);
    const propertyType = formData.get("propertyType") as any;
    const segment = (formData.get("segment") as any) || null;
    const purpose = (formData.get("purpose") as any) || "venda";
    const priceCents = parseBrlToCents(formData.get("priceCents") as string);
    const priceLabel = (formData.get("priceLabel") as string) || null;
    const priceVisible = formData.get("priceVisible") === "on";
    const condoFeeCents = parseBrlToCents(formData.get("condoFeeCents") as string);
    const iptuCents = parseBrlToCents(formData.get("iptuCents") as string);
    const areaBuiltM2 = (formData.get("areaBuiltM2") as string) || null;
    const bedrooms = formData.get("bedrooms") ? parseInt(formData.get("bedrooms") as string, 10) : null;
    const suites = formData.get("suites") ? parseInt(formData.get("suites") as string, 10) : null;
    const bathrooms = formData.get("bathrooms") ? parseInt(formData.get("bathrooms") as string, 10) : null;
    const parkingSpaces = formData.get("parkingSpaces") ? parseInt(formData.get("parkingSpaces") as string, 10) : null;
    const neighborhood = (formData.get("neighborhood") as string) || null;
    const city = (formData.get("city") as string) || "Niterói";
    const state = (formData.get("state") as string) || "RJ";
    const addressStreet = (formData.get("addressStreet") as string) || null;
    const developer = (formData.get("developer") as string) || null;
    const description = (formData.get("description") as string) || null;

    // Recalcular campos pendentes
    const missing: string[] = [];
    if (!priceCents && !priceLabel) missing.push("Preço / Valores");
    if (!neighborhood) missing.push("Bairro");
    if (!areaBuiltM2) missing.push("Metragem (m²)");
    if (!bedrooms) missing.push("Quartos");

    await db
      .update(propertyImportDrafts)
      .set({
        title,
        suggestedSlug,
        propertyType,
        segment,
        purpose,
        priceCents,
        priceLabel,
        priceVisible,
        condoFeeCents,
        iptuCents,
        areaBuiltM2,
        bedrooms,
        suites,
        bathrooms,
        parkingSpaces,
        neighborhood,
        city,
        state,
        addressStreet,
        developer,
        description,
        missingFields: missing,
        status: missing.length > 0 ? "com_pendencias" : "aguardando_revisao",
        reviewedBy: user.id,
        reviewedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(propertyImportDrafts.id, draftId));

    revalidatePath(`/admin/import/rascunhos/${draftId}`);
    revalidatePath("/admin/import/rascunhos");
    return { success: true };
  } catch (err: any) {
    return { error: err.message || "Erro ao salvar rascunho." };
  }
}

export async function toggleDraftImageSelectionAction(
  imageId: string,
  selected: boolean
): Promise<{ success: boolean }> {
  await db
    .update(propertyImportDraftImages)
    .set({ selected, updatedAt: new Date() })
    .where(eq(propertyImportDraftImages.id, imageId));

  return { success: true };
}

export async function setDraftImageCoverAction(
  imageId: string,
  draftId: string
): Promise<{ success: boolean }> {
  // Desmarcar outras capas
  await db
    .update(propertyImportDraftImages)
    .set({ isCover: false, updatedAt: new Date() })
    .where(eq(propertyImportDraftImages.draftId, draftId));

  // Marcar a nova capa
  await db
    .update(propertyImportDraftImages)
    .set({ isCover: true, updatedAt: new Date() })
    .where(eq(propertyImportDraftImages.id, imageId));

  return { success: true };
}

export async function rejectDraftAction(
  draftId: string
): Promise<{ success?: boolean; error?: string }> {
  const user = await getCurrentUser();
  if (!user || (!user.isMaster && !user.permissions.includes("import.review") && user.role !== "admin")) {
    return { error: "Sem permissão para rejeitar rascunhos." };
  }

  await db
    .update(propertyImportDrafts)
    .set({
      status: "rejeitado",
      reviewedBy: user.id,
      reviewedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(propertyImportDrafts.id, draftId));

  revalidatePath("/admin/import/rascunhos");
  return { success: true };
}

// ---------------------------------------------------------------- APROVAÇÃO E INSERÇÃO NO CATÁLOGO OFICIAL

export async function approveDraftAndCreatePropertyAction(
  draftId: string
): Promise<{ success?: boolean; error?: string; propertyId?: string }> {
  const user = await getCurrentUser();
  if (!user || (!user.isMaster && !user.permissions.includes("import.approve") && user.role !== "admin")) {
    return { error: "Sem permissão para aprovar e cadastrar imóveis oficiais." };
  }

  const detail = await getDraftDetailAction(draftId);
  if (!detail || !detail.draft) {
    return { error: "Rascunho não encontrado." };
  }

  const draft = detail.draft;

  // Validações obrigatórias do catálogo oficial
  if (!draft.title || !draft.suggestedSlug || !draft.propertyType) {
    return { error: "Título, slug e tipo de imóvel são obrigatórios para aprovação." };
  }

  try {
    // 1. Garantir slug único
    let finalSlug = draft.suggestedSlug;
    const existingSlug = await db
      .select({ id: properties.id })
      .from(properties)
      .where(eq(properties.slug, finalSlug))
      .limit(1);

    if (existingSlug.length > 0) {
      finalSlug = `${finalSlug}-${Math.random().toString(36).slice(2, 6)}`;
    }

    // 2. Fazer o download das imagens selecionadas do Drive e upload para o Supabase Storage
    const selectedImages = detail.images.filter((img) => img.selected);
    const uploadedImagePaths: Array<{ path: string; isCover: boolean; sortOrder: number }> = [];

    const supabase = createAdminClient();

    for (let i = 0; i < selectedImages.length; i++) {
      const img = selectedImages[i];
      try {
        const buffer = await downloadDriveFileBuffer(img.driveFileId);
        const ext = img.originalName.split(".").pop()?.toLowerCase() || "webp";
        const storagePath = `${finalSlug}/${Date.now()}-${i}.${ext}`;

        const contentType =
          ext === "png"
            ? "image/png"
            : ext === "webp"
            ? "image/webp"
            : ext === "avif"
            ? "image/avif"
            : "image/jpeg";

        const { error: uploadError } = await supabase.storage
          .from("properties")
          .upload(storagePath, buffer, {
            contentType,
            upsert: false,
          });

        if (!uploadError) {
          uploadedImagePaths.push({
            path: storagePath,
            isCover: img.isCover || (i === 0 && uploadedImagePaths.length === 0),
            sortOrder: i,
          });
        } else {
          console.error(`Erro ao fazer upload da imagem ${img.originalName}:`, uploadError);
        }
      } catch (uploadErr) {
        console.error(`Erro ao baixar/enviar imagem ${img.originalName}:`, uploadErr);
      }
    }

    // 3. Criar registro oficial no banco (SEMPRE como 'rascunho' - REGRA FUNDAMENTAL)
    const [createdProperty] = await db
      .insert(properties)
      .values({
        title: draft.title,
        slug: finalSlug,
        propertyType: draft.propertyType,
        segment: draft.segment,
        purpose: draft.purpose,
        status: "rascunho", // NUNCA publicado automaticamente!
        description: draft.description,
        priceCents: draft.priceCents,
        priceLabel: draft.priceLabel,
        priceVisible: draft.priceVisible,
        condoFeeCents: draft.condoFeeCents,
        iptuCents: draft.iptuCents,
        areaBuiltM2: draft.areaBuiltM2,
        areaTotalM2: draft.areaTotalM2,
        areasOptions: draft.areasOptions,
        bedrooms: draft.bedrooms,
        suites: draft.suites,
        bathrooms: draft.bathrooms,
        parkingSpaces: draft.parkingSpaces,
        neighborhood: draft.neighborhood,
        city: draft.city || "Niterói",
        state: draft.state || "RJ",
        addressStreet: draft.addressStreet,
        addressNumber: draft.addressNumber,
        addressComplement: draft.addressComplement,
        addressVisible: draft.addressVisible,
        developer: draft.developer,
        features: draft.features,
        createdBy: user.id,
      })
      .returning({ id: properties.id, slug: properties.slug });

    // 4. Inserir imagens na tabela oficial property_images
    if (uploadedImagePaths.length > 0) {
      await db.insert(propertyImages).values(
        uploadedImagePaths.map((img) => ({
          propertyId: createdProperty.id,
          path: img.path,
          sortOrder: img.sortOrder,
          isCover: img.isCover,
        }))
      );
    }

    // 5. Atualizar o rascunho para 'importado' e vincular ao imóvel oficial
    await db
      .update(propertyImportDrafts)
      .set({
        status: "importado",
        approvedBy: user.id,
        approvedAt: new Date(),
        importedPropertyId: createdProperty.id,
        updatedAt: new Date(),
      })
      .where(eq(propertyImportDrafts.id, draftId));

    revalidatePath("/admin/imoveis");
    revalidatePath("/admin/import");
    revalidatePath(`/admin/import/rascunhos/${draftId}`);

    return {
      success: true,
      propertyId: createdProperty.id,
    };
  } catch (err: any) {
    console.error("Erro ao aprovar rascunho de importação:", err);
    return { error: err.message || "Erro interno ao cadastrar imóvel aprovado." };
  }
}
