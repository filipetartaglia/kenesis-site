CREATE TABLE "developments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"developer" text,
	"builder" text,
	"location" text,
	"description" text,
	"features" text[],
	"delivery_estimate" date,
	"status" text DEFAULT 'lancamento' NOT NULL,
	"commercial_contacts" text,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "owners" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"phone" text,
	"email" text,
	"cpf_cnpj" text,
	"address" text,
	"commercial_conditions" text,
	"notes" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "partners" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"type" text DEFAULT 'corretor' NOT NULL,
	"phone" text,
	"email" text,
	"company" text,
	"internal_owner_id" uuid,
	"partnership_conditions" text,
	"notes" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "property_captures" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"property_id" uuid,
	"owner_id" uuid,
	"capturer_id" uuid,
	"partner_id" uuid,
	"title" text NOT NULL,
	"address" text,
	"stage" text DEFAULT 'oportunidade_identificada' NOT NULL,
	"pendencies" text,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "properties" ADD COLUMN "owner_id" uuid;--> statement-breakpoint
ALTER TABLE "properties" ADD COLUMN "capturer_id" uuid;--> statement-breakpoint
ALTER TABLE "properties" ADD COLUMN "development_id" uuid;--> statement-breakpoint
ALTER TABLE "properties" ADD COLUMN "commercial_status" text DEFAULT 'disponivel' NOT NULL;--> statement-breakpoint
ALTER TABLE "properties" ADD COLUMN "exclusivity" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "properties" ADD COLUMN "agreed_commission_percent" numeric(5, 2);--> statement-breakpoint
ALTER TABLE "properties" ADD COLUMN "internal_notes" text;--> statement-breakpoint
ALTER TABLE "partners" ADD CONSTRAINT "partners_internal_owner_id_users_id_fk" FOREIGN KEY ("internal_owner_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "property_captures" ADD CONSTRAINT "property_captures_property_id_properties_id_fk" FOREIGN KEY ("property_id") REFERENCES "public"."properties"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "property_captures" ADD CONSTRAINT "property_captures_owner_id_owners_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."owners"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "property_captures" ADD CONSTRAINT "property_captures_capturer_id_users_id_fk" FOREIGN KEY ("capturer_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "property_captures" ADD CONSTRAINT "property_captures_partner_id_partners_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."partners"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "properties" ADD CONSTRAINT "properties_capturer_id_users_id_fk" FOREIGN KEY ("capturer_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;