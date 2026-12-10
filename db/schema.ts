import { sql, type SQL } from "drizzle-orm";
import {
  bigint,
  boolean,
  char,
  check,
  customType,
  date,
  index,
  numeric,
  pgEnum,
  pgTable,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

// Modelo de dados da Kenesis. Origem: docs/superpowers/specs (§7) + as 7 correções
// decididas na revisão de 04/08/2026 — cada uma está marcada com "correção N" abaixo.

/** Postgres não tem tipo tsvector no drizzle; declarado à mão. */
const tsvector = customType<{ data: string }>({
  dataType: () => "tsvector",
});

/** Toda tabela carrega as duas (correção 7). */
const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
};

const primaryId = () => uuid("id").primaryKey().default(sql`gen_random_uuid()`);

// ---------------------------------------------------------------- enums

export const userRole = pgEnum("user_role", ["admin", "corretor"]);

export const propertyType = pgEnum("property_type", [
  "casa",
  "apartamento",
  "terreno",
  "empreendimento",
  "cobertura",
  "comercial",
]);

export const segment = pgEnum("segment", ["medio_padrao", "alto_padrao"]);

export const propertyStatus = pgEnum("property_status", [
  "rascunho",
  "publicado",
  "reservado",
  "vendido",
  "arquivado",
]);

export const listingPurpose = pgEnum("listing_purpose", ["venda", "locacao"]);

export const leadStatus = pgEnum("lead_status", [
  "novo",
  "em_atendimento",
  "convertido",
  "perdido",
]);

// ---------------------------------------------------------------- users

/**
 * Login e equipe pública na mesma tabela: são a mesma pessoa, e tabelas
 * separadas divergem no primeiro update esquecido.
 *
 * `role` é PERMISSÃO; o cargo exibido no site é `jobTitle`. Se os dois se
 * chamassem "role", alguém renderiza "admin" no card da home.
 */
export const users = pgTable("users", {
  id: primaryId(),
  email: text("email").notNull().unique(),

  // correção 1: nulável. Sem hash, a pessoa aparece na seção Equipe e não
  // consegue entrar — em vez de carregar uma senha descartável que ninguém revoga.
  passwordHash: text("password_hash"),

  name: text("name").notNull(),
  role: userRole("role").notNull(),

  jobTitle: text("job_title"),
  creci: text("creci"),
  whatsapp: text("whatsapp"),
  bio: text("bio"),
  photoPath: text("photo_path"),
  location: text("location"),

  isPublic: boolean("is_public").notNull().default(false),
  sortOrder: smallint("sort_order").notNull().default(0),

  // Desativa em vez de excluir: properties.created_by e leads.handled_by
  // precisam continuar apontando para alguém.
  isActive: boolean("is_active").notNull().default(true),

  mustChangePassword: boolean("must_change_password").notNull().default(false),
  failedLoginAttempts: smallint("failed_login_attempts").notNull().default(0),
  lockedUntil: timestamp("locked_until", { withTimezone: true }),

  ...timestamps,
});

// ---------------------------------------------------------------- user_permissions

export const userPermissions = pgTable(
  "user_permissions",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    permission: text("permission").notNull(),
  },
  (t) => [
    uniqueIndex("user_permissions_unique_idx").on(t.userId, t.permission),
  ]
);

// ---------------------------------------------------------------- properties

export const properties = pgTable(
  "properties",
  {
    id: primaryId(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),

    propertyType: propertyType("property_type").notNull(),
    // Padrão de acabamento é dimensão separada do tipo: uma casa pode ser alto padrão.
    segment: segment("segment"),
    purpose: listingPurpose("purpose").notNull().default("venda"),
    status: propertyStatus("status").notNull().default("rascunho"),
    description: text("description"),

    // correção 6: em `venda` é o preço; em `locacao`, o aluguel mensal.
    // Formatação sempre pela função que recebe `purpose` junto — nunca solta.
    priceCents: bigint("price_cents", { mode: "number" }),
    // Texto livre opcional: "A partir de R$ 450.000", "Consulte valores", etc.
    // Quando preenchido, substitui a formatação automática do priceCents.
    priceLabel: text("price_label"),
    // O valor é sempre gravado; isto controla apenas a exibição.
    priceVisible: boolean("price_visible").notNull().default(false),
    condoFeeCents: bigint("condo_fee_cents", { mode: "number" }),
    iptuCents: bigint("iptu_cents", { mode: "number" }),

    areaTotalM2: numeric("area_total_m2", { precision: 10, scale: 2 }),
    areaBuiltM2: numeric("area_built_m2", { precision: 10, scale: 2 }),
    // Opções múltiplas de área útil para empreendimentos (ex: ["45 m²", "67 m²", "89 m²"])
    areasOptions: text("areas_options").array(),
    bedrooms: smallint("bedrooms"),
    suites: smallint("suites"),
    bathrooms: smallint("bathrooms"),
    parkingSpaces: smallint("parking_spaces"),

    neighborhood: text("neighborhood"),
    city: text("city").notNull().default("Niterói"),
    state: char("state", { length: 2 }).notNull().default("RJ"),
    zip: text("zip"),
    addressStreet: text("address_street"),
    addressNumber: text("address_number"),
    addressComplement: text("address_complement"),
    // Endereço completo é guardado, mas oculto por padrão — padrão de mercado
    // por segurança do imóvel ocupado.
    addressVisible: boolean("address_visible").notNull().default(false),
    latitude: numeric("latitude", { precision: 10, scale: 7 }),
    longitude: numeric("longitude", { precision: 10, scale: 7 }),

    features: text("features").array(),
    developer: text("developer"),
    deliveryEstimate: date("delivery_estimate"),

    isFeatured: boolean("is_featured").notNull().default(false),
    featuredOrder: smallint("featured_order"),

    metaTitle: text("meta_title"),
    metaDescription: text("meta_description"),

    // correção 4: a configuração 'portuguese' precisa ser literal — a forma de um
    // argumento não é IMMUTABLE e o CREATE TABLE falha. E sem coalesce, um único
    // campo nulo zera o vetor inteiro em silêncio: o imóvel some da busca.
    searchVector: tsvector("search_vector").generatedAlwaysAs(
      (): SQL => sql`to_tsvector('portuguese',
        coalesce(${properties.title}, '') || ' ' ||
        coalesce(${properties.description}, '') || ' ' ||
        coalesce(${properties.neighborhood}, '') || ' ' ||
        coalesce(${properties.city}, ''))`
    ),

    // Sem onDelete de propósito: usuário se desativa (is_active), não se exclui.
    // O NO ACTION padrão é a rede — barra a exclusão física acidental de quem
    // tem autoria registrada.
    createdBy: uuid("created_by").references(() => users.id),
    publishedAt: timestamp("published_at", { withTimezone: true }),

    // --- Evolução Portfólio (Fase 2) ---
    ownerId: uuid("owner_id"),
    capturerId: uuid("capturer_id").references(() => users.id),
    developmentId: uuid("development_id"),
    commercialStatus: text("commercial_status").notNull().default("disponivel"),
    exclusivity: boolean("exclusivity").notNull().default(false),
    agreedCommissionPercent: numeric("agreed_commission_percent", { precision: 5, scale: 2 }),
    internalNotes: text("internal_notes"),

    ...timestamps,
  },
  (t) => [
    // A query mais quente do site: listagem pública, mais recentes primeiro.
    index("properties_status_published_idx").on(t.status, t.publishedAt.desc()),
    // Alimentam /imoveis/bairro/* e /imoveis/tipo/*.
    index("properties_neighborhood_idx").on(t.neighborhood),
    index("properties_type_idx").on(t.propertyType),
    index("properties_search_idx").using("gin", t.searchVector),
    index("properties_features_idx").using("gin", t.features),
  ]
);

// ---------------------------------------------------------------- property_images

export const propertyImages = pgTable(
  "property_images",
  {
    id: primaryId(),
    propertyId: uuid("property_id")
      .notNull()
      .references(() => properties.id, { onDelete: "cascade" }),

    // Caminho no storage, nunca URL: trocar de provedor vira troca de env var,
    // não UPDATE em massa.
    path: text("path").notNull(),
    alt: text("alt"),
    sortOrder: smallint("sort_order").notNull().default(0),
    isCover: boolean("is_cover").notNull().default(false),

    ...timestamps,
  },
  (t) => [
    index("property_images_property_order_idx").on(t.propertyId, t.sortOrder),
    // correção 2: sem isto, um imóvel pode terminar com zero capas (og:image vazio)
    // ou com cinco — e a capa passa a ser a que o banco devolver primeiro.
    uniqueIndex("property_images_one_cover_idx")
      .on(t.propertyId)
      .where(sql`${t.isCover}`),
  ]
);

// ---------------------------------------------------------------- property_slug_history

/**
 * Slug alterado → a URL antiga responde 301. Sem isto, todo link já enviado por
 * WhatsApp vira 404 e o ranking acumulado zera.
 *
 * correção 3: a unicidade aqui é separada da de `properties.slug`. Quem gera o
 * slug precisa consultar as DUAS tabelas — senão um imóvel novo pode receber um
 * slug que já é passado de outro, e a mesma URL passa a ter dois donos.
 */
export const propertySlugHistory = pgTable("property_slug_history", {
  id: primaryId(),
  propertyId: uuid("property_id")
    .notNull()
    .references(() => properties.id, { onDelete: "cascade" }),
  slug: text("slug").notNull().unique(),
  createdAt: timestamps.createdAt,
});

// ---------------------------------------------------------------- testimonials

/** Única tabela sem chave estrangeira: o depoimento não aponta para imóvel nem corretor. */
export const testimonials = pgTable("testimonials", {
  id: primaryId(),
  quote: text("quote").notNull(),
  authorName: text("author_name").notNull(),
  authorRole: text("author_role"),
  photoPath: text("photo_path"),
  isPublished: boolean("is_published").notNull().default(false),
  sortOrder: smallint("sort_order").notNull().default(0),
  ...timestamps,
});

// ---------------------------------------------------------------- leads

export const leads = pgTable(
  "leads",
  {
    id: primaryId(),
    name: text("name").notNull(),

    // correção 5: nenhum dos dois é obrigatório sozinho — quem chega pelo celular
    // quer deixar o WhatsApp e sair. Qual campo o formulário exige é decisão da
    // Kenesis e muda sem migration; o banco só recusa o lead sem contato nenhum.
    phone: text("phone"),
    email: text("email"),

    message: text("message"),

    // set null, não cascade: excluir um imóvel não pode apagar quem demonstrou
    // interesse nele. O lead vira contato geral — que é o que property_id nulo
    // já significa. Sem esta cláusula o padrão é NO ACTION, e aí nenhum imóvel
    // com lead pode ser excluído: o painel quebraria justamente nos que deram certo.
    propertyId: uuid("property_id").references(() => properties.id, {
      onDelete: "set null",
    }),
    status: leadStatus("status").notNull().default("novo"),

    utmSource: text("utm_source"),
    utmMedium: text("utm_medium"),
    utmCampaign: text("utm_campaign"),
    utmContent: text("utm_content"),
    utmTerm: text("utm_term"),
    referrer: text("referrer"),
    landingPage: text("landing_page"),

    // SHA-256 com salt (LGPD). Existe para o throttle anti-spam, não para identificar.
    ipHash: text("ip_hash"),

    handledBy: uuid("handled_by").references(() => users.id),
    handledAt: timestamp("handled_at", { withTimezone: true }),

    // --- Evolução CRM (Fase 1) ---
    pipelineStage: text("pipeline_stage").notNull().default("novo_lead"),
    clientId: uuid("client_id"),
    whatsapp: text("whatsapp"),
    origin: text("origin"),
    campaign: text("campaign"),
    operationType: text("operation_type"), // venda | locacao | ambos
    budgetMinCents: bigint("budget_min_cents", { mode: "number" }),
    budgetMaxCents: bigint("budget_max_cents", { mode: "number" }),
    desiredRegion: text("desired_region"),
    purposeObjective: text("purpose_objective"), // moradia | investimento | comercial
    timeframe: text("timeframe"),
    lastInteractionAt: timestamp("last_interaction_at", { withTimezone: true }),
    nextActionAt: timestamp("next_action_at", { withTimezone: true }),
    nextActionNote: text("next_action_note"),
    lossReason: text("loss_reason"),
    notes: text("notes"),

    ...timestamps,
  },
  (t) => [
    check(
      "leads_contato_check",
      sql`${t.phone} is not null or ${t.email} is not null`
    ),
    index("leads_status_created_idx").on(t.status, t.createdAt.desc()),
    // É o que torna o throttle uma query barata em vez de varredura.
    index("leads_ip_created_idx").on(t.ipHash, t.createdAt),
  ]
);

// ---------------------------------------------------------------- KENESIS IMPORT (STAGING)

export const importDraftStatus = pgEnum("import_draft_status", [
  "aguardando_processamento",
  "processando",
  "aguardando_revisao",
  "com_pendencias",
  "aprovado",
  "rejeitado",
  "importado",
]);

export const importFileStatus = pgEnum("import_file_status", [
  "novo",
  "processando",
  "processado",
  "ignorado",
  "erro",
]);

export const importJobStatus = pgEnum("import_job_status", [
  "aguardando",
  "processando",
  "concluido",
  "erro",
]);

/** Conexão OAuth com o Google Drive */
export const driveConnections = pgTable("drive_connections", {
  id: primaryId(),
  accountEmail: text("account_email").notNull(),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  tokenExpiresAt: timestamp("token_expires_at", { withTimezone: true }),
  rootFolderId: text("root_folder_id").notNull().default("1RU0K7aDqa9TzPj88WuEdPrUG-RbodemI"),
  isActive: boolean("is_active").notNull().default(true),
  createdBy: uuid("created_by").references(() => users.id),
  ...timestamps,
});

/** Execuções de sincronização/varredura */
export const importJobs = pgTable("import_jobs", {
  id: primaryId(),
  folderId: text("folder_id").notNull(),
  folderName: text("folder_name"),
  status: importJobStatus("status").notNull().default("aguardando"),
  totalFiles: smallint("total_files").notNull().default(0),
  processedFiles: smallint("processed_files").notNull().default(0),
  logs: text("logs"),
  startedAt: timestamp("started_at", { withTimezone: true }),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
  createdBy: uuid("created_by").references(() => users.id),
  ...timestamps,
});

/** Arquivos descobertos no Google Drive */
export const importFiles = pgTable(
  "import_files",
  {
    id: primaryId(),
    driveFileId: text("drive_file_id").notNull().unique(),
    driveParentId: text("drive_parent_id"),
    name: text("name").notNull(),
    mimeType: text("mime_type").notNull(),
    fileExtension: text("file_extension"),
    sizeBytes: bigint("size_bytes", { mode: "number" }),
    modifiedTime: timestamp("modified_time", { withTimezone: true }),
    md5Checksum: text("md5_checksum"),
    webViewLink: text("web_view_link"),
    status: importFileStatus("status").notNull().default("novo"),
    extractedMetadata: text("extracted_metadata"),
    jobId: uuid("job_id").references(() => importJobs.id, { onDelete: "set null" }),
    ...timestamps,
  },
  (t) => [
    index("import_files_parent_idx").on(t.driveParentId),
    index("import_files_status_idx").on(t.status),
  ]
);

/** Rascunhos de imóveis aguardando revisão e aprovação humana */
export const propertyImportDrafts = pgTable(
  "property_import_drafts",
  {
    id: primaryId(),
    status: importDraftStatus("status").notNull().default("aguardando_revisao"),

    title: text("title").notNull(),
    suggestedSlug: text("suggested_slug").notNull(),
    propertyType: propertyType("property_type").notNull().default("apartamento"),
    segment: segment("segment"),
    purpose: listingPurpose("purpose").notNull().default("venda"),
    description: text("description"),

    priceCents: bigint("price_cents", { mode: "number" }),
    priceLabel: text("price_label"),
    priceVisible: boolean("price_visible").notNull().default(false),
    condoFeeCents: bigint("condo_fee_cents", { mode: "number" }),
    iptuCents: bigint("iptu_cents", { mode: "number" }),

    areaTotalM2: numeric("area_total_m2", { precision: 10, scale: 2 }),
    areaBuiltM2: numeric("area_built_m2", { precision: 10, scale: 2 }),
    areasOptions: text("areas_options").array(),
    bedrooms: smallint("bedrooms"),
    suites: smallint("suites"),
    bathrooms: smallint("bathrooms"),
    parkingSpaces: smallint("parking_spaces"),

    neighborhood: text("neighborhood"),
    city: text("city").notNull().default("Niterói"),
    state: char("state", { length: 2 }).notNull().default("RJ"),
    zip: text("zip"),
    addressStreet: text("address_street"),
    addressNumber: text("address_number"),
    addressComplement: text("address_complement"),
    addressVisible: boolean("address_visible").notNull().default(false),

    features: text("features").array(),
    developer: text("developer"),
    deliveryEstimate: date("delivery_estimate"),

    // Indicadores de qualidade da extração
    missingFields: text("missing_fields").array(),
    conflicts: text("conflicts"), // JSON
    duplicateWarning: text("duplicate_warning"), // JSON

    sourceFolderId: text("source_folder_id"),
    sourceFileIds: text("source_file_ids").array(),

    reviewedBy: uuid("reviewed_by").references(() => users.id),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    approvedBy: uuid("approved_by").references(() => users.id),
    approvedAt: timestamp("approved_at", { withTimezone: true }),

    importedPropertyId: uuid("imported_property_id").references(() => properties.id, {
      onDelete: "set null",
    }),

    ...timestamps,
  },
  (t) => [
    index("import_drafts_status_idx").on(t.status),
    index("import_drafts_imported_prop_idx").on(t.importedPropertyId),
  ]
);

/** Imagens associadas a um rascunho de importação */
export const propertyImportDraftImages = pgTable(
  "property_import_draft_images",
  {
    id: primaryId(),
    draftId: uuid("draft_id")
      .notNull()
      .references(() => propertyImportDrafts.id, { onDelete: "cascade" }),
    driveFileId: text("drive_file_id").notNull(),
    storagePath: text("storage_path"),
    originalName: text("original_name").notNull(),
    imageCategory: text("image_category").notNull().default("outro"), // fachada, area_comum, interior, planta, perspectiva, outro
    sortOrder: smallint("sort_order").notNull().default(0),
    isCover: boolean("is_cover").notNull().default(false),
    selected: boolean("selected").notNull().default(true),
    ...timestamps,
  },
  (t) => [
    index("import_draft_images_draft_idx").on(t.draftId),
  ]
);

// ---------------------------------------------------------------- CRM & OPERAÇÃO COMERCIAL (FASE 1)

export const visitStatus = pgEnum("visit_status", [
  "solicitada",
  "agendada",
  "confirmada",
  "realizada",
  "cancelada",
  "nao_compareceu",
]);

export const negotiationStatus = pgEnum("negotiation_status", [
  "em_andamento",
  "proposta_enviada",
  "contraproposta",
  "analise_documental",
  "aguardando_financiamento",
  "fechada",
  "cancelada",
  "perdida",
]);

export const activityStatus = pgEnum("activity_status", [
  "pendente",
  "em_andamento",
  "concluida",
  "cancelada",
]);

export const activityPriority = pgEnum("activity_priority", [
  "baixa",
  "media",
  "alta",
  "urgente",
]);

/** Cadastro central de clientes (um cliente pode ter vários leads, visitas e negociações) */
export const clients = pgTable(
  "clients",
  {
    id: primaryId(),
    name: text("name").notNull(),
    email: text("email"),
    phone: text("phone"),
    whatsapp: text("whatsapp"),
    cpfCnpj: text("cpf_cnpj"),
    origin: text("origin"),
    notes: text("notes"),
    assignedTo: uuid("assigned_to").references(() => users.id),
    isActive: boolean("is_active").notNull().default(true),
    ...timestamps,
  },
  (t) => [
    index("clients_email_idx").on(t.email),
    index("clients_phone_idx").on(t.phone),
    index("clients_assigned_idx").on(t.assignedTo),
  ]
);

/** Linha do tempo / histórico de interações do lead ou cliente */
export const leadInteractions = pgTable(
  "lead_interactions",
  {
    id: primaryId(),
    leadId: uuid("lead_id")
      .notNull()
      .references(() => leads.id, { onDelete: "cascade" }),
    clientId: uuid("client_id").references(() => clients.id, { onDelete: "set null" }),
    userId: uuid("user_id").references(() => users.id),
    type: text("type").notNull(), // ligacao | mensagem | reuniao | visita | proposta | status | anotacao | tarefa | responsavel
    description: text("description").notNull(),
    metadata: text("metadata"), // JSON opcional
    createdAt: timestamps.createdAt,
  },
  (t) => [
    index("lead_interactions_lead_created_idx").on(t.leadId, t.createdAt.desc()),
  ]
);

/** Visitas agendadas e realizadas */
export const visits = pgTable(
  "visits",
  {
    id: primaryId(),
    leadId: uuid("lead_id").references(() => leads.id, { onDelete: "set null" }),
    clientId: uuid("client_id").references(() => clients.id, { onDelete: "set null" }),
    propertyId: uuid("property_id").references(() => properties.id, { onDelete: "set null" }),
    brokerId: uuid("broker_id").references(() => users.id),
    scheduledAt: timestamp("scheduled_at", { withTimezone: true }).notNull(),
    status: visitStatus("status").notNull().default("agendada"),
    confirmed: boolean("confirmed").notNull().default(false),
    addressNote: text("address_note"),
    notes: text("notes"),
    outcome: text("outcome"),
    ...timestamps,
  },
  (t) => [
    index("visits_scheduled_idx").on(t.scheduledAt),
    index("visits_broker_idx").on(t.brokerId),
    index("visits_status_idx").on(t.status),
  ]
);

/** Negociações e propostas comerciais */
export const negotiations = pgTable(
  "negotiations",
  {
    id: primaryId(),
    leadId: uuid("lead_id").references(() => leads.id, { onDelete: "set null" }),
    clientId: uuid("client_id").references(() => clients.id, { onDelete: "set null" }),
    propertyId: uuid("property_id").references(() => properties.id, { onDelete: "set null" }),
    brokerId: uuid("broker_id").references(() => users.id),
    status: negotiationStatus("status").notNull().default("em_andamento"),
    listedPriceCents: bigint("listed_price_cents", { mode: "number" }),
    proposedPriceCents: bigint("proposed_price_cents", { mode: "number" }),
    negotiatedPriceCents: bigint("negotiated_price_cents", { mode: "number" }),
    commissionPercent: numeric("commission_percent", { precision: 5, scale: 2 }),
    commissionCents: bigint("commission_cents", { mode: "number" }),
    conditions: text("conditions"),
    notes: text("notes"),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    index("negotiations_status_idx").on(t.status),
    index("negotiations_broker_idx").on(t.brokerId),
  ]
);

/** Tarefas, follow-ups e agenda operacional */
export const crmActivities = pgTable(
  "crm_activities",
  {
    id: primaryId(),
    title: text("title").notNull(),
    description: text("description"),
    type: text("type").notNull().default("retorno_lead"), // retorno_lead | ligacao | reuniao | visita | captacao | envio_proposta | cobranca | renovacao_contrato | pendencia_documental | administrativa
    priority: activityPriority("priority").notNull().default("media"),
    status: activityStatus("status").notNull().default("pendente"),
    dueAt: timestamp("due_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    assignedTo: uuid("assigned_to").references(() => users.id),
    createdBy: uuid("created_by").references(() => users.id),
    leadId: uuid("lead_id").references(() => leads.id, { onDelete: "cascade" }),
    clientId: uuid("client_id").references(() => clients.id, { onDelete: "set null" }),
    propertyId: uuid("property_id").references(() => properties.id, { onDelete: "set null" }),
    negotiationId: uuid("negotiations_id").references(() => negotiations.id, { onDelete: "set null" }),
    ...timestamps,
  },
  (t) => [
    index("crm_activities_assigned_status_idx").on(t.assignedTo, t.status),
    index("crm_activities_due_idx").on(t.dueAt),
  ]
);

// ---------------------------------------------------------------- PORTFÓLIO & PARCEIROS (FASE 2)

/** Cadastro centralizado de proprietários */
export const owners = pgTable("owners", {
  id: primaryId(),
  name: text("name").notNull(),
  phone: text("phone"),
  email: text("email"),
  cpfCnpj: text("cpf_cnpj"),
  address: text("address"),
  commercialConditions: text("commercial_conditions"),
  notes: text("notes"),
  isActive: boolean("is_active").notNull().default(true),
  ...timestamps,
});

/** Parceiros (corretores externos, imobiliárias, indicadores, incorporadoras, etc.) */
export const partners = pgTable("partners", {
  id: primaryId(),
  name: text("name").notNull(),
  type: text("type").notNull().default("corretor"), // corretor | imobiliaria | indicador | captador | incorporadora | gerente_comercial | prestador_servico
  phone: text("phone"),
  email: text("email"),
  company: text("company"),
  internalOwnerId: uuid("internal_owner_id").references(() => users.id),
  partnershipConditions: text("partnership_conditions"),
  notes: text("notes"),
  isActive: boolean("is_active").notNull().default(true),
  ...timestamps,
});

/** Empreendimentos imobiliários */
export const developments = pgTable("developments", {
  id: primaryId(),
  name: text("name").notNull(),
  developer: text("developer"),
  builder: text("builder"),
  location: text("location"),
  description: text("description"),
  features: text("features").array(),
  deliveryEstimate: date("delivery_estimate"),
  status: text("status").notNull().default("lancamento"), // lancamento | em_obras | pronto | esgotado
  commercialContacts: text("commercial_contacts"),
  notes: text("notes"),
  ...timestamps,
});

/** Fluxo de captação de imóveis */
export const propertyCaptures = pgTable("property_captures", {
  id: primaryId(),
  propertyId: uuid("property_id").references(() => properties.id, { onDelete: "set null" }),
  ownerId: uuid("owner_id").references(() => owners.id, { onDelete: "set null" }),
  capturerId: uuid("capturer_id").references(() => users.id),
  partnerId: uuid("partner_id").references(() => partners.id, { onDelete: "set null" }),
  title: text("title").notNull(),
  address: text("address"),
  stage: text("stage").notNull().default("oportunidade_identificada"),
  pendencies: text("pendencies"),
  notes: text("notes"),
  ...timestamps,
});

