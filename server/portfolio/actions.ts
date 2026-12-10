"use server";

import { db } from "@/db/client";
import { developments, owners, partners, propertyCaptures, users } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requirePermission } from "@/server/auth";

export const CAPTURE_STAGES = [
  { id: "oportunidade_identificada", label: "Oportunidade identificada" },
  { id: "proprietario_contatado", label: "Proprietário contatado" },
  { id: "imovel_avaliado", label: "Imóvel avaliado" },
  { id: "documentacao_solicitada", label: "Documentação solicitada" },
  { id: "condicoes_negociadas", label: "Condições negociadas" },
  { id: "autorizacao_comercializacao", label: "Autorização de comercialização" },
  { id: "imovel_aprovado", label: "Imóvel aprovado" },
  { id: "disponivel_portfolio", label: "Disponível no portfólio" },
] as const;

// ---------------------------------------------------------------- PROPRIETÁRIOS

export async function findOwners() {
  await requirePermission("properties.read");
  try {
    return await db.select().from(owners).orderBy(desc(owners.createdAt));
  } catch (e) {
    console.error("[Portfolio] Erro ao buscar proprietários:", e);
    return [];
  }
}

export async function createOwner(data: {
  name: string;
  phone?: string;
  email?: string;
  cpfCnpj?: string;
  address?: string;
  commercialConditions?: string;
  notes?: string;
}): Promise<{ error?: string }> {
  await requirePermission("properties.update");
  if (!data.name.trim()) return { error: "Nome do proprietário é obrigatório." };

  try {
    await db.insert(owners).values({
      name: data.name.trim(),
      phone: data.phone || null,
      email: data.email || null,
      cpfCnpj: data.cpfCnpj || null,
      address: data.address || null,
      commercialConditions: data.commercialConditions || null,
      notes: data.notes || null,
    });
    revalidatePath("/admin/proprietarios");
    return {};
  } catch (e: any) {
    return { error: e.message || "Erro ao cadastrar proprietário." };
  }
}

// ---------------------------------------------------------------- PARCEIROS

export async function findPartners() {
  await requirePermission("properties.read");
  try {
    return await db
      .select({
        id: partners.id,
        name: partners.name,
        type: partners.type,
        phone: partners.phone,
        email: partners.email,
        company: partners.company,
        partnershipConditions: partners.partnershipConditions,
        internalOwnerName: users.name,
        isActive: partners.isActive,
        createdAt: partners.createdAt,
      })
      .from(partners)
      .leftJoin(users, eq(partners.internalOwnerId, users.id))
      .orderBy(desc(partners.createdAt));
  } catch (e) {
    console.error("[Portfolio] Erro ao buscar parceiros:", e);
    return [];
  }
}

export async function createPartner(data: {
  name: string;
  type: string;
  phone?: string;
  email?: string;
  company?: string;
  partnershipConditions?: string;
  notes?: string;
}): Promise<{ error?: string }> {
  const user = await requirePermission("properties.update");
  if (!data.name.trim()) return { error: "Nome do parceiro é obrigatório." };

  try {
    await db.insert(partners).values({
      name: data.name.trim(),
      type: data.type || "corretor",
      phone: data.phone || null,
      email: data.email || null,
      company: data.company || null,
      internalOwnerId: user.id,
      partnershipConditions: data.partnershipConditions || null,
      notes: data.notes || null,
    });
    revalidatePath("/admin/parceiros");
    return {};
  } catch (e: any) {
    return { error: e.message || "Erro ao cadastrar parceiro." };
  }
}

// ---------------------------------------------------------------- EMPREENDIMENTOS

export async function findDevelopments() {
  await requirePermission("properties.read");
  try {
    return await db.select().from(developments).orderBy(desc(developments.createdAt));
  } catch (e) {
    console.error("[Portfolio] Erro ao buscar empreendimentos:", e);
    return [];
  }
}

export async function createDevelopment(data: {
  name: string;
  developer?: string;
  builder?: string;
  location?: string;
  status?: string;
  deliveryEstimate?: string;
  description?: string;
}): Promise<{ error?: string }> {
  await requirePermission("properties.update");
  if (!data.name.trim()) return { error: "Nome do empreendimento é obrigatório." };

  try {
    await db.insert(developments).values({
      name: data.name.trim(),
      developer: data.developer || null,
      builder: data.builder || null,
      location: data.location || null,
      status: data.status || "lancamento",
      deliveryEstimate: data.deliveryEstimate || null,
      description: data.description || null,
    });
    revalidatePath("/admin/empreendimentos");
    return {};
  } catch (e: any) {
    return { error: e.message || "Erro ao cadastrar empreendimento." };
  }
}

// ---------------------------------------------------------------- CAPTAÇÕES

export async function findCaptures() {
  await requirePermission("properties.read");
  try {
    return await db
      .select({
        id: propertyCaptures.id,
        title: propertyCaptures.title,
        address: propertyCaptures.address,
        stage: propertyCaptures.stage,
        pendencies: propertyCaptures.pendencies,
        ownerName: owners.name,
        capturerName: users.name,
        createdAt: propertyCaptures.createdAt,
      })
      .from(propertyCaptures)
      .leftJoin(owners, eq(propertyCaptures.ownerId, owners.id))
      .leftJoin(users, eq(propertyCaptures.capturerId, users.id))
      .orderBy(desc(propertyCaptures.createdAt));
  } catch (e) {
    console.error("[Portfolio] Erro ao buscar captações:", e);
    return [];
  }
}

export async function createCapture(data: {
  title: string;
  address?: string;
  pendencies?: string;
  notes?: string;
}): Promise<{ error?: string }> {
  const user = await requirePermission("properties.update");
  if (!data.title.trim()) return { error: "Título da captação é obrigatório." };

  try {
    await db.insert(propertyCaptures).values({
      title: data.title.trim(),
      address: data.address || null,
      pendencies: data.pendencies || null,
      notes: data.notes || null,
      capturerId: user.id,
      stage: "oportunidade_identificada",
    });
    revalidatePath("/admin/captacoes");
    return {};
  } catch (e: any) {
    return { error: e.message || "Erro ao registrar captação." };
  }
}

export async function updateCaptureStage(id: string, stage: string): Promise<{ error?: string }> {
  await requirePermission("properties.update");
  try {
    await db
      .update(propertyCaptures)
      .set({ stage, updatedAt: new Date() })
      .where(eq(propertyCaptures.id, id));
    revalidatePath("/admin/captacoes");
    return {};
  } catch (e: any) {
    return { error: e.message || "Erro ao atualizar etapa da captação." };
  }
}
