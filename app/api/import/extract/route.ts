import { createHash } from "node:crypto";
import { db } from "@/db/client";
import { importFiles } from "@/db/schema";
import { getCurrentUser } from "@/server/auth";
import {
  extractFromPdf,
  extractFromSpreadsheet,
  ExtractedPropertyData,
  slugify,
} from "@/server/import/extractor";
import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

const MAX_DOC_SIZE = 10 * 1024 * 1024; // 10MB por documento
const ALLOWED_EXTENSIONS = ["pdf", "xlsx", "xls", "csv"];

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
    }

    const canImport =
      user.isMaster ||
      user.role === "admin" ||
      user.permissions.includes("import.sync") ||
      user.permissions.includes("import.review");

    if (!canImport) {
      return NextResponse.json(
        { error: "Sem permissão para processar documentos de importação." },
        { status: 403 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const folderName = (formData.get("folderName") as string | null) || "upload-direto";

    if (!file) {
      return NextResponse.json({ error: "Nenhum documento enviado." }, { status: 400 });
    }

    if (file.size > MAX_DOC_SIZE) {
      return NextResponse.json(
        { error: `O arquivo "${file.name}" excede o limite de 10MB.` },
        { status: 400 }
      );
    }

    const safeName = file.name.replace(/[/\\]/g, "_").trim() || "documento";
    const ext = safeName.split(".").pop()?.toLowerCase() || "";

    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      return NextResponse.json(
        { error: `Formato não suportado (${ext}). Envie PDF, XLSX, XLS ou CSV.` },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());

    // Verificação básica de assinatura mágica para PDF
    if (ext === "pdf" && buffer.subarray(0, 4).toString("ascii") !== "%PDF") {
      return NextResponse.json(
        { error: `O arquivo "${safeName}" não possui assinatura válida de PDF.` },
        { status: 400 }
      );
    }

    const sha256 = createHash("sha256").update(buffer).digest("hex");
    const localFileId = `local:${sha256}`;

    const [existingFile] = await db
      .select({
        id: importFiles.id,
        name: importFiles.name,
        createdAt: importFiles.createdAt,
      })
      .from(importFiles)
      .where(eq(importFiles.driveFileId, localFileId))
      .limit(1);

    let extracted: Partial<ExtractedPropertyData> = {};
    let parseStatus: "processado" | "erro" = "processado";

    try {
      if (ext === "pdf") {
        extracted = await extractFromPdf(buffer);
      } else {
        extracted = extractFromSpreadsheet(buffer);
      }
    } catch (parseErr) {
      console.error(`Erro ao extrair dados de ${safeName}:`, parseErr);
      parseStatus = "erro";
    }

    const folderKey = `upload:${slugify(folderName) || "geral"}`;

    await db
      .insert(importFiles)
      .values({
        driveFileId: localFileId,
        driveParentId: folderKey,
        name: safeName,
        mimeType:
          file.type ||
          (ext === "pdf"
            ? "application/pdf"
            : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"),
        fileExtension: ext,
        sizeBytes: file.size,
        modifiedTime: file.lastModified ? new Date(file.lastModified) : new Date(),
        md5Checksum: sha256,
        webViewLink: null,
        status: parseStatus,
        extractedMetadata: JSON.stringify(extracted),
      })
      .onConflictDoUpdate({
        target: importFiles.driveFileId,
        set: {
          name: safeName,
          driveParentId: folderKey,
          status: parseStatus,
          extractedMetadata: JSON.stringify(extracted),
          updatedAt: new Date(),
        },
      });

    return NextResponse.json({
      fileId: localFileId,
      name: safeName,
      hash: sha256,
      alreadyImported: !!existingFile,
      previousFileName: existingFile?.name || null,
      status: parseStatus,
      extracted,
    });
  } catch (err: any) {
    console.error("Erro no endpoint /api/import/extract:", err);
    return NextResponse.json(
      { error: "Erro interno ao processar documento." },
      { status: 500 }
    );
  }
}
