import { db } from "@/db/client";
import { properties, propertyImportDrafts, propertySlugHistory } from "@/db/schema";
import { eq, or, sql, and, ne } from "drizzle-orm";
import { slugify } from "./extractor";

export type DuplicateMatch = {
  type: "imovel_oficial" | "rascunho_existente";
  id: string;
  title: string;
  slug: string;
  matchReason: string;
  confidence: "alta" | "media" | "baixa";
};

/**
 * Normaliza string para comparação fonética/semântica simples
 */
function normalizeForComparison(str: string | null | undefined): string {
  if (!str) return "";
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

/**
 * Verifica duplicidades com imóveis já cadastrados e rascunhos existentes
 */
export async function checkDuplicates(params: {
  title: string;
  slug?: string;
  neighborhood?: string | null;
  developer?: string | null;
  sourceFileIds?: string[];
  currentDraftId?: string;
}): Promise<DuplicateMatch[]> {
  const matches: DuplicateMatch[] = [];
  const targetSlug = params.slug || slugify(params.title);
  const normalizedTitle = normalizeForComparison(params.title);

  // 1. Verificar slug idêntico no catálogo oficial
  const officialBySlug = await db
    .select({
      id: properties.id,
      title: properties.title,
      slug: properties.slug,
      neighborhood: properties.neighborhood,
      developer: properties.developer,
    })
    .from(properties)
    .where(eq(properties.slug, targetSlug))
    .limit(1);

  if (officialBySlug.length > 0) {
    matches.push({
      type: "imovel_oficial",
      id: officialBySlug[0].id,
      title: officialBySlug[0].title,
      slug: officialBySlug[0].slug,
      matchReason: `Slug exato correspondente ("${targetSlug}") no catálogo oficial.`,
      confidence: "alta",
    });
  }

  // 2. Verificar histórico de slugs de imóveis oficiais
  const historyBySlug = await db
    .select({
      propertyId: propertySlugHistory.propertyId,
      slug: propertySlugHistory.slug,
    })
    .from(propertySlugHistory)
    .where(eq(propertySlugHistory.slug, targetSlug))
    .limit(1);

  if (historyBySlug.length > 0 && !matches.some((m) => m.id === historyBySlug[0].propertyId)) {
    matches.push({
      type: "imovel_oficial",
      id: historyBySlug[0].propertyId,
      title: `(Histórico de URL: ${historyBySlug[0].slug})`,
      slug: historyBySlug[0].slug,
      matchReason: `URL coincide com redirecionamento histórico de outro imóvel.`,
      confidence: "alta",
    });
  }

  // 3. Verificar por título similar ou mesmo bairro + incorporadora
  const allOfficial = await db
    .select({
      id: properties.id,
      title: properties.title,
      slug: properties.slug,
      neighborhood: properties.neighborhood,
      developer: properties.developer,
    })
    .from(properties)
    .limit(200);

  for (const prop of allOfficial) {
    if (matches.some((m) => m.id === prop.id)) continue;

    const currentNormalized = normalizeForComparison(prop.title);
    if (currentNormalized === normalizedTitle) {
      matches.push({
        type: "imovel_oficial",
        id: prop.id,
        title: prop.title,
        slug: prop.slug,
        matchReason: `Título idêntico a um imóvel já cadastrado.`,
        confidence: "alta",
      });
    } else if (
      params.developer &&
      prop.developer &&
      normalizeForComparison(params.developer) === normalizeForComparison(prop.developer) &&
      params.neighborhood &&
      prop.neighborhood &&
      normalizeForComparison(params.neighborhood) === normalizeForComparison(prop.neighborhood)
    ) {
      matches.push({
        type: "imovel_oficial",
        id: prop.id,
        title: prop.title,
        slug: prop.slug,
        matchReason: `Mesma incorporadora ("${prop.developer}") no mesmo bairro ("${prop.neighborhood}").`,
        confidence: "media",
      });
    }
  }

  // 4. Verificar outros rascunhos em andamento
  const conditions = [
    eq(propertyImportDrafts.suggestedSlug, targetSlug),
  ];
  if (params.currentDraftId) {
    // Excluir o próprio rascunho sendo editado
    conditions.push(ne(propertyImportDrafts.id, params.currentDraftId) as any);
  }

  const draftsBySlug = await db
    .select({
      id: propertyImportDrafts.id,
      title: propertyImportDrafts.title,
      slug: propertyImportDrafts.suggestedSlug,
      status: propertyImportDrafts.status,
    })
    .from(propertyImportDrafts)
    .where(and(...conditions))
    .limit(5);

  for (const draft of draftsBySlug) {
    matches.push({
      type: "rascunho_existente",
      id: draft.id,
      title: draft.title,
      slug: draft.slug,
      matchReason: `Já existe outro rascunho com o mesmo slug (Status: ${draft.status}).`,
      confidence: "alta",
    });
  }

  return matches;
}
