"use server";

import { db } from "@/db/client";
import {
  clients,
  crmActivities,
  leadInteractions,
  leads,
  negotiations,
  properties,
  users,
  visits,
} from "@/db/schema";
import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireAuth, requirePermission } from "@/server/auth";

// ---------------------------------------------------------------- FUNIL & LEADS CRM

export type FunnelLead = {
  id: string;
  name: string;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  status: string;
  pipelineStage: string;
  origin: string | null;
  campaign: string | null;
  operationType: string | null;
  budgetMinCents: number | null;
  budgetMaxCents: number | null;
  desiredRegion: string | null;
  purposeObjective: string | null;
  timeframe: string | null;
  propertyId: string | null;
  propertyTitle: string | null;
  handledBy: string | null;
  handlerName: string | null;
  clientId: string | null;
  lastInteractionAt: Date | null;
  nextActionAt: Date | null;
  nextActionNote: string | null;
  lossReason: string | null;
  notes: string | null;
  createdAt: Date;
};

export async function findLeadsForFunnel(): Promise<FunnelLead[]> {
  await requirePermission("leads.read");

  try {
    const rows = await db
      .select({
        id: leads.id,
        name: leads.name,
        phone: leads.phone,
        whatsapp: leads.whatsapp,
        email: leads.email,
        status: leads.status,
        pipelineStage: leads.pipelineStage,
        origin: leads.origin,
        campaign: leads.campaign,
        operationType: leads.operationType,
        budgetMinCents: leads.budgetMinCents,
        budgetMaxCents: leads.budgetMaxCents,
        desiredRegion: leads.desiredRegion,
        purposeObjective: leads.purposeObjective,
        timeframe: leads.timeframe,
        propertyId: leads.propertyId,
        propertyTitle: properties.title,
        handledBy: leads.handledBy,
        handlerName: users.name,
        clientId: leads.clientId,
        lastInteractionAt: leads.lastInteractionAt,
        nextActionAt: leads.nextActionAt,
        nextActionNote: leads.nextActionNote,
        lossReason: leads.lossReason,
        notes: leads.notes,
        createdAt: leads.createdAt,
      })
      .from(leads)
      .leftJoin(properties, eq(leads.propertyId, properties.id))
      .leftJoin(users, eq(leads.handledBy, users.id))
      .orderBy(desc(leads.createdAt));

    return rows as FunnelLead[];
  } catch (e) {
    console.error("[CRM] Erro ao buscar leads do funil (verifique se a migration 0004 foi aplicada):", e);
    return [];
  }
}

function mapStageToLegacyStatus(
  stage: string
): "novo" | "em_atendimento" | "convertido" | "perdido" {
  if (stage === "novo_lead" || stage === "aguardando_atendimento") return "novo";
  if (stage === "fechado") return "convertido";
  if (stage === "perdido") return "perdido";
  return "em_atendimento";
}

export async function updateLeadPipelineStage(
  leadId: string,
  stage: string,
  lossReason?: string
): Promise<{ error?: string }> {
  const user = await requirePermission("leads.update");

  try {
    const legacyStatus = mapStageToLegacyStatus(stage);
    await db
      .update(leads)
      .set({
        pipelineStage: stage,
        status: legacyStatus,
        lossReason: stage === "perdido" ? lossReason || null : null,
        lastInteractionAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(leads.id, leadId));

    await db.insert(leadInteractions).values({
      leadId,
      userId: user.id,
      type: "status",
      description: `Etapa alterada para "${stage}"${lossReason ? ` — Motivo: ${lossReason}` : ""}`,
    });

    revalidatePath("/admin/funil");
    revalidatePath("/admin/leads");
    revalidatePath(`/admin/leads/${leadId}`);
    revalidatePath("/admin/dashboard");
    return {};
  } catch (e: any) {
    return { error: e.message || "Erro ao mover lead no funil." };
  }
}

export async function assignLeadHandler(
  leadId: string,
  userId: string | null
): Promise<{ error?: string }> {
  const currentUser = await requirePermission("leads.update");

  try {
    await db
      .update(leads)
      .set({
        handledBy: userId,
        handledAt: userId ? new Date() : null,
        updatedAt: new Date(),
      })
      .where(eq(leads.id, leadId));

    await db.insert(leadInteractions).values({
      leadId,
      userId: currentUser.id,
      type: "responsavel",
      description: userId ? "Responsável pelo atendimento atualizado." : "Responsável removido.",
    });

    revalidatePath("/admin/funil");
    revalidatePath("/admin/leads");
    revalidatePath(`/admin/leads/${leadId}`);
    return {};
  } catch (e: any) {
    return { error: e.message || "Erro ao atribuir responsável." };
  }
}

export async function updateLeadDetails(
  leadId: string,
  data: {
    whatsapp?: string | null;
    origin?: string | null;
    campaign?: string | null;
    operationType?: string | null;
    budgetMinCents?: number | null;
    budgetMaxCents?: number | null;
    desiredRegion?: string | null;
    purposeObjective?: string | null;
    timeframe?: string | null;
    nextActionAt?: string | null;
    nextActionNote?: string | null;
    notes?: string | null;
    propertyId?: string | null;
  }
): Promise<{ error?: string }> {
  await requirePermission("leads.update");

  try {
    await db
      .update(leads)
      .set({
        whatsapp: data.whatsapp ?? undefined,
        origin: data.origin ?? undefined,
        campaign: data.campaign ?? undefined,
        operationType: data.operationType ?? undefined,
        budgetMinCents: data.budgetMinCents ?? undefined,
        budgetMaxCents: data.budgetMaxCents ?? undefined,
        desiredRegion: data.desiredRegion ?? undefined,
        purposeObjective: data.purposeObjective ?? undefined,
        timeframe: data.timeframe ?? undefined,
        nextActionAt: data.nextActionAt ? new Date(data.nextActionAt) : null,
        nextActionNote: data.nextActionNote ?? undefined,
        notes: data.notes ?? undefined,
        propertyId: data.propertyId === "" ? null : data.propertyId ?? undefined,
        updatedAt: new Date(),
      })
      .where(eq(leads.id, leadId));

    revalidatePath("/admin/funil");
    revalidatePath("/admin/leads");
    revalidatePath(`/admin/leads/${leadId}`);
    return {};
  } catch (e: any) {
    return { error: e.message || "Erro ao atualizar dados do lead." };
  }
}

export async function addLeadInteraction(
  leadId: string,
  type: string,
  description: string
): Promise<{ error?: string }> {
  const user = await requirePermission("leads.update");

  if (!description.trim()) {
    return { error: "Descrição da interação é obrigatória." };
  }

  try {
    await db.insert(leadInteractions).values({
      leadId,
      userId: user.id,
      type,
      description: description.trim(),
    });

    await db
      .update(leads)
      .set({ lastInteractionAt: new Date(), updatedAt: new Date() })
      .where(eq(leads.id, leadId));

    revalidatePath(`/admin/leads/${leadId}`);
    revalidatePath("/admin/funil");
    return {};
  } catch (e: any) {
    return { error: e.message || "Erro ao registrar interação." };
  }
}

export async function getLeadTimeline(leadId: string) {
  await requirePermission("leads.read");

  return db
    .select({
      id: leadInteractions.id,
      type: leadInteractions.type,
      description: leadInteractions.description,
      createdAt: leadInteractions.createdAt,
      userName: users.name,
    })
    .from(leadInteractions)
    .leftJoin(users, eq(leadInteractions.userId, users.id))
    .where(eq(leadInteractions.leadId, leadId))
    .orderBy(desc(leadInteractions.createdAt));
}

// ---------------------------------------------------------------- CLIENTES

export async function findClients(search?: string) {
  await requirePermission("leads.read");

  try {
    const condition = search
      ? or(
          ilike(clients.name, `%${search}%`),
          ilike(clients.email, `%${search}%`),
          ilike(clients.phone, `%${search}%`)
        )
      : undefined;

    return await db
      .select({
        id: clients.id,
        name: clients.name,
        email: clients.email,
        phone: clients.phone,
        whatsapp: clients.whatsapp,
        origin: clients.origin,
        assignedTo: clients.assignedTo,
        assignedName: users.name,
        isActive: clients.isActive,
        createdAt: clients.createdAt,
      })
      .from(clients)
      .leftJoin(users, eq(clients.assignedTo, users.id))
      .where(condition)
      .orderBy(desc(clients.createdAt));
  } catch (e) {
    console.error("[CRM] Erro ao buscar clientes (verifique se a migration 0004 foi aplicada):", e);
    return [];
  }
}

export async function createClientAction(data: {
  name: string;
  email?: string;
  phone?: string;
  whatsapp?: string;
  origin?: string;
  notes?: string;
  forceCreate?: boolean;
}): Promise<{ id?: string; duplicateWarning?: string; error?: string }> {
  const user = await requirePermission("leads.update");

  if (!data.name.trim()) {
    return { error: "Nome do cliente é obrigatório." };
  }

  try {
    if (!data.forceCreate && (data.email || data.phone)) {
      const dupConditions = [];
      if (data.email) dupConditions.push(eq(clients.email, data.email.trim()));
      if (data.phone) dupConditions.push(eq(clients.phone, data.phone.trim()));

      if (dupConditions.length > 0) {
        const existing = await db
          .select({ id: clients.id, name: clients.name })
          .from(clients)
          .where(or(...dupConditions))
          .limit(1);

        if (existing.length > 0) {
          return {
            duplicateWarning: `Já existe um cliente cadastrado com este e-mail ou telefone: "${existing[0].name}".`,
          };
        }
      }
    }

    const [created] = await db
      .insert(clients)
      .values({
        name: data.name.trim(),
        email: data.email?.trim() || null,
        phone: data.phone?.trim() || null,
        whatsapp: data.whatsapp?.trim() || null,
        origin: data.origin || null,
        notes: data.notes || null,
        assignedTo: user.id,
      })
      .returning({ id: clients.id });

    revalidatePath("/admin/clientes");
    return { id: created.id };
  } catch (e: any) {
    return { error: e.message || "Erro ao cadastrar cliente." };
  }
}

// ---------------------------------------------------------------- VISITAS

export async function findVisits() {
  await requirePermission("leads.read");

  try {
    return await db
      .select({
        id: visits.id,
        scheduledAt: visits.scheduledAt,
        status: visits.status,
        confirmed: visits.confirmed,
        addressNote: visits.addressNote,
        notes: visits.notes,
        outcome: visits.outcome,
        leadId: visits.leadId,
        leadName: leads.name,
        clientId: visits.clientId,
        clientName: clients.name,
        propertyId: visits.propertyId,
        propertyTitle: properties.title,
        brokerId: visits.brokerId,
        brokerName: users.name,
        createdAt: visits.createdAt,
      })
      .from(visits)
      .leftJoin(leads, eq(visits.leadId, leads.id))
      .leftJoin(clients, eq(visits.clientId, clients.id))
      .leftJoin(properties, eq(visits.propertyId, properties.id))
      .leftJoin(users, eq(visits.brokerId, users.id))
      .orderBy(desc(visits.scheduledAt));
  } catch (e) {
    console.error("[CRM] Erro ao buscar visitas (verifique se a migration 0004 foi aplicada):", e);
    return [];
  }
}

export async function createVisit(data: {
  leadId?: string | null;
  clientId?: string | null;
  propertyId?: string | null;
  brokerId?: string | null;
  scheduledAt: string;
  addressNote?: string;
  notes?: string;
}): Promise<{ error?: string }> {
  const user = await requirePermission("leads.update");

  try {
    await db.insert(visits).values({
      leadId: data.leadId || null,
      clientId: data.clientId || null,
      propertyId: data.propertyId || null,
      brokerId: data.brokerId || user.id,
      scheduledAt: new Date(data.scheduledAt),
      status: "agendada",
      addressNote: data.addressNote || null,
      notes: data.notes || null,
    });

    if (data.leadId) {
      await db.insert(leadInteractions).values({
        leadId: data.leadId,
        userId: user.id,
        type: "visita",
        description: `Visita agendada para ${new Date(data.scheduledAt).toLocaleString("pt-BR")}.`,
      });
    }

    revalidatePath("/admin/visitas");
    revalidatePath("/admin/funil");
    return {};
  } catch (e: any) {
    return { error: e.message || "Erro ao agendar visita." };
  }
}

export async function updateVisitStatus(
  id: string,
  status: "solicitada" | "agendada" | "confirmada" | "realizada" | "cancelada" | "nao_compareceu",
  outcome?: string
): Promise<{ error?: string }> {
  await requirePermission("leads.update");

  try {
    await db
      .update(visits)
      .set({
        status,
        confirmed: status === "confirmada" || status === "realizada",
        outcome: outcome ?? undefined,
        updatedAt: new Date(),
      })
      .where(eq(visits.id, id));

    revalidatePath("/admin/visitas");
    return {};
  } catch (e: any) {
    return { error: e.message || "Erro ao atualizar visita." };
  }
}

// ---------------------------------------------------------------- NEGOCIAÇÕES

export async function findNegotiations() {
  await requirePermission("leads.read");

  try {
    return await db
      .select({
        id: negotiations.id,
        status: negotiations.status,
        listedPriceCents: negotiations.listedPriceCents,
        proposedPriceCents: negotiations.proposedPriceCents,
        negotiatedPriceCents: negotiations.negotiatedPriceCents,
        commissionPercent: negotiations.commissionPercent,
        commissionCents: negotiations.commissionCents,
        conditions: negotiations.conditions,
        notes: negotiations.notes,
        closedAt: negotiations.closedAt,
        leadId: negotiations.leadId,
        leadName: leads.name,
        clientId: negotiations.clientId,
        clientName: clients.name,
        propertyId: negotiations.propertyId,
        propertyTitle: properties.title,
        brokerId: negotiations.brokerId,
        brokerName: users.name,
        createdAt: negotiations.createdAt,
      })
      .from(negotiations)
      .leftJoin(leads, eq(negotiations.leadId, leads.id))
      .leftJoin(clients, eq(negotiations.clientId, clients.id))
      .leftJoin(properties, eq(negotiations.propertyId, properties.id))
      .leftJoin(users, eq(negotiations.brokerId, users.id))
      .orderBy(desc(negotiations.createdAt));
  } catch (e) {
    console.error("[CRM] Erro ao buscar negociações (verifique se a migration 0004 foi aplicada):", e);
    return [];
  }
}

export async function createNegotiation(data: {
  leadId?: string | null;
  clientId?: string | null;
  propertyId?: string | null;
  brokerId?: string | null;
  listedPriceCents?: number | null;
  proposedPriceCents?: number | null;
  commissionPercent?: string | null;
  conditions?: string;
  notes?: string;
}): Promise<{ error?: string }> {
  const user = await requirePermission("leads.update");

  try {
    await db.insert(negotiations).values({
      leadId: data.leadId || null,
      clientId: data.clientId || null,
      propertyId: data.propertyId || null,
      brokerId: data.brokerId || user.id,
      status: "em_andamento",
      listedPriceCents: data.listedPriceCents ?? null,
      proposedPriceCents: data.proposedPriceCents ?? null,
      commissionPercent: data.commissionPercent || null,
      conditions: data.conditions || null,
      notes: data.notes || null,
    });

    revalidatePath("/admin/negociacoes");
    return {};
  } catch (e: any) {
    return { error: e.message || "Erro ao criar negociação." };
  }
}

export async function updateNegotiationStatus(
  id: string,
  status:
    | "em_andamento"
    | "proposta_enviada"
    | "contraproposta"
    | "analise_documental"
    | "aguardando_financiamento"
    | "fechada"
    | "cancelada"
    | "perdida",
  negotiatedPriceCents?: number | null
): Promise<{ error?: string }> {
  await requirePermission("leads.update");

  try {
    await db
      .update(negotiations)
      .set({
        status,
        negotiatedPriceCents: negotiatedPriceCents ?? undefined,
        closedAt: status === "fechada" ? new Date() : undefined,
        updatedAt: new Date(),
      })
      .where(eq(negotiations.id, id));

    revalidatePath("/admin/negociacoes");
    return {};
  } catch (e: any) {
    return { error: e.message || "Erro ao atualizar negociação." };
  }
}

// ---------------------------------------------------------------- ATIVIDADES / AGENDA

export async function findActivities(onlyMine = false) {
  const user = await requireAuth();

  try {
    const condition = onlyMine ? eq(crmActivities.assignedTo, user.id) : undefined;

    return await db
      .select({
        id: crmActivities.id,
        title: crmActivities.title,
        description: crmActivities.description,
        type: crmActivities.type,
        priority: crmActivities.priority,
        status: crmActivities.status,
        dueAt: crmActivities.dueAt,
        completedAt: crmActivities.completedAt,
        assignedTo: crmActivities.assignedTo,
        assignedName: users.name,
        leadId: crmActivities.leadId,
        leadName: leads.name,
        propertyId: crmActivities.propertyId,
        propertyTitle: properties.title,
        createdAt: crmActivities.createdAt,
      })
      .from(crmActivities)
      .leftJoin(users, eq(crmActivities.assignedTo, users.id))
      .leftJoin(leads, eq(crmActivities.leadId, leads.id))
      .leftJoin(properties, eq(crmActivities.propertyId, properties.id))
      .where(condition)
      .orderBy(sql`${crmActivities.dueAt} ASC NULLS LAST`, desc(crmActivities.createdAt));
  } catch (e) {
    console.error("[CRM] Erro ao buscar atividades (verifique se a migration 0004 foi aplicada):", e);
    return [];
  }
}

export async function createActivity(data: {
  title: string;
  description?: string;
  type: string;
  priority?: "baixa" | "media" | "alta" | "urgente";
  dueAt?: string;
  assignedTo?: string;
  leadId?: string;
  propertyId?: string;
}): Promise<{ error?: string }> {
  const user = await requireAuth();

  if (!data.title.trim()) {
    return { error: "Título da atividade é obrigatório." };
  }

  try {
    await db.insert(crmActivities).values({
      title: data.title.trim(),
      description: data.description || null,
      type: data.type || "retorno_lead",
      priority: data.priority || "media",
      status: "pendente",
      dueAt: data.dueAt ? new Date(data.dueAt) : null,
      assignedTo: data.assignedTo || user.id,
      createdBy: user.id,
      leadId: data.leadId || null,
      propertyId: data.propertyId || null,
    });

    revalidatePath("/admin/agenda");
    return {};
  } catch (e: any) {
    return { error: e.message || "Erro ao criar atividade." };
  }
}

export async function completeActivity(id: string): Promise<{ error?: string }> {
  await requireAuth();

  try {
    await db
      .update(crmActivities)
      .set({
        status: "concluida",
        completedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(crmActivities.id, id));

    revalidatePath("/admin/agenda");
    return {};
  } catch (e: any) {
    return { error: e.message || "Erro ao concluir atividade." };
  }
}
