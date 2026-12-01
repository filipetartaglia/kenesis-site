CREATE TYPE "public"."import_draft_status" AS ENUM('aguardando_processamento', 'processando', 'aguardando_revisao', 'com_pendencias', 'aprovado', 'rejeitado', 'importado');--> statement-breakpoint
CREATE TYPE "public"."import_file_status" AS ENUM('novo', 'processando', 'processado', 'ignorado', 'erro');--> statement-breakpoint
CREATE TYPE "public"."import_job_status" AS ENUM('aguardando', 'processando', 'concluido', 'erro');--> statement-breakpoint
CREATE TABLE "drive_connections" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"account_email" text NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"token_expires_at" timestamp with time zone,
	"root_folder_id" text DEFAULT '1RU0K7aDqa9TzPj88WuEdPrUG-RbodemI' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "import_files" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"drive_file_id" text NOT NULL,
	"drive_parent_id" text,
	"name" text NOT NULL,
	"mime_type" text NOT NULL,
	"file_extension" text,
	"size_bytes" bigint,
	"modified_time" timestamp with time zone,
	"md5_checksum" text,
	"web_view_link" text,
	"status" "import_file_status" DEFAULT 'novo' NOT NULL,
	"extracted_metadata" text,
	"job_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "import_files_drive_file_id_unique" UNIQUE("drive_file_id")
);
--> statement-breakpoint
CREATE TABLE "import_jobs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"folder_id" text NOT NULL,
	"folder_name" text,
	"status" "import_job_status" DEFAULT 'aguardando' NOT NULL,
	"total_files" smallint DEFAULT 0 NOT NULL,
	"processed_files" smallint DEFAULT 0 NOT NULL,
	"logs" text,
	"started_at" timestamp with time zone,
	"finished_at" timestamp with time zone,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "property_import_draft_images" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"draft_id" uuid NOT NULL,
	"drive_file_id" text NOT NULL,
	"storage_path" text,
	"original_name" text NOT NULL,
	"image_category" text DEFAULT 'outro' NOT NULL,
	"sort_order" smallint DEFAULT 0 NOT NULL,
	"is_cover" boolean DEFAULT false NOT NULL,
	"selected" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "property_import_drafts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"status" "import_draft_status" DEFAULT 'aguardando_revisao' NOT NULL,
	"title" text NOT NULL,
	"suggested_slug" text NOT NULL,
	"property_type" "property_type" DEFAULT 'apartamento' NOT NULL,
	"segment" "segment",
	"purpose" "listing_purpose" DEFAULT 'venda' NOT NULL,
	"description" text,
	"price_cents" bigint,
	"price_label" text,
	"price_visible" boolean DEFAULT false NOT NULL,
	"condo_fee_cents" bigint,
	"iptu_cents" bigint,
	"area_total_m2" numeric(10, 2),
	"area_built_m2" numeric(10, 2),
	"areas_options" text[],
	"bedrooms" smallint,
	"suites" smallint,
	"bathrooms" smallint,
	"parking_spaces" smallint,
	"neighborhood" text,
	"city" text DEFAULT 'Niterói' NOT NULL,
	"state" char(2) DEFAULT 'RJ' NOT NULL,
	"zip" text,
	"address_street" text,
	"address_number" text,
	"address_complement" text,
	"address_visible" boolean DEFAULT false NOT NULL,
	"features" text[],
	"developer" text,
	"delivery_estimate" date,
	"missing_fields" text[],
	"conflicts" text,
	"duplicate_warning" text,
	"source_folder_id" text,
	"source_file_ids" text[],
	"reviewed_by" uuid,
	"reviewed_at" timestamp with time zone,
	"approved_by" uuid,
	"approved_at" timestamp with time zone,
	"imported_property_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "drive_connections" ADD CONSTRAINT "drive_connections_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "import_files" ADD CONSTRAINT "import_files_job_id_import_jobs_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."import_jobs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "import_jobs" ADD CONSTRAINT "import_jobs_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "property_import_draft_images" ADD CONSTRAINT "property_import_draft_images_draft_id_property_import_drafts_id_fk" FOREIGN KEY ("draft_id") REFERENCES "public"."property_import_drafts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "property_import_drafts" ADD CONSTRAINT "property_import_drafts_reviewed_by_users_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "property_import_drafts" ADD CONSTRAINT "property_import_drafts_approved_by_users_id_fk" FOREIGN KEY ("approved_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "property_import_drafts" ADD CONSTRAINT "property_import_drafts_imported_property_id_properties_id_fk" FOREIGN KEY ("imported_property_id") REFERENCES "public"."properties"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "import_files_parent_idx" ON "import_files" USING btree ("drive_parent_id");--> statement-breakpoint
CREATE INDEX "import_files_status_idx" ON "import_files" USING btree ("status");--> statement-breakpoint
CREATE INDEX "import_draft_images_draft_idx" ON "property_import_draft_images" USING btree ("draft_id");--> statement-breakpoint
CREATE INDEX "import_drafts_status_idx" ON "property_import_drafts" USING btree ("status");--> statement-breakpoint
CREATE INDEX "import_drafts_imported_prop_idx" ON "property_import_drafts" USING btree ("imported_property_id");