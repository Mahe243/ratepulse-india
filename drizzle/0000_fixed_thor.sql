CREATE TABLE "announcement_sources" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"announcement_id" uuid NOT NULL,
	"source_url" text NOT NULL,
	"publisher" text NOT NULL,
	"source_type" text NOT NULL,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "announcements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"institution_id" uuid,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"category" text NOT NULL,
	"product_category" text NOT NULL,
	"benchmark_type" text,
	"previous_rate" numeric(6, 3),
	"revised_rate" numeric(6, 3),
	"delta_bps" integer,
	"announcement_date" date NOT NULL,
	"publication_date" date NOT NULL,
	"effective_date" date,
	"customer_category" text DEFAULT 'All Eligible Customers' NOT NULL,
	"verification_status" text DEFAULT 'awaiting_verification' NOT NULL,
	"summary" text NOT NULL,
	"customer_implication" text NOT NULL,
	"canonical_url" text,
	"content_hash" text NOT NULL,
	"is_reference_fixture" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "audit_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"actor" text NOT NULL,
	"action" text NOT NULL,
	"target_table" text NOT NULL,
	"target_id" uuid,
	"reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "borrower_reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"institution_id" uuid NOT NULL,
	"report_type" text NOT NULL,
	"product_category" text NOT NULL,
	"benchmark_type" text,
	"previous_rate" numeric(6, 3) NOT NULL,
	"revised_rate" numeric(6, 3) NOT NULL,
	"effective_date" date NOT NULL,
	"supporting_url" text,
	"notes" text,
	"client_hash" text NOT NULL,
	"status" text DEFAULT 'borrower_reported' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "deposit_rates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"institution_id" uuid NOT NULL,
	"product_id" uuid,
	"deposit_category" text NOT NULL,
	"tenure_label" text NOT NULL,
	"tenure_min_days" integer NOT NULL,
	"tenure_max_days" integer NOT NULL,
	"general_rate" numeric(6, 3) NOT NULL,
	"senior_rate" numeric(6, 3),
	"is_callable" boolean DEFAULT true NOT NULL,
	"payout_type" text DEFAULT 'cumulative' NOT NULL,
	"min_deposit_inr" numeric(14, 2),
	"announcement_date" date NOT NULL,
	"effective_date" date NOT NULL,
	"verification_status" text DEFAULT 'officially_verified' NOT NULL,
	"source_url" text NOT NULL,
	"notes" text,
	"is_reference_fixture" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "institution_aliases" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"institution_id" uuid NOT NULL,
	"alias" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "institutions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"short_name" text NOT NULL,
	"category" text NOT NULL,
	"official_website" text NOT NULL,
	"rates_page_url" text NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "lending_benchmarks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"institution_id" uuid NOT NULL,
	"benchmark_type" text NOT NULL,
	"benchmark_name" text NOT NULL,
	"current_rate" numeric(6, 3) NOT NULL,
	"previous_rate" numeric(6, 3),
	"effective_date" date NOT NULL,
	"announcement_date" date NOT NULL,
	"reset_frequency" text DEFAULT 'Quarterly' NOT NULL,
	"verification_status" text DEFAULT 'officially_verified' NOT NULL,
	"source_url" text NOT NULL,
	"is_reference_fixture" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "lending_rates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"institution_id" uuid NOT NULL,
	"product_id" uuid,
	"benchmark_id" uuid,
	"loan_category" text NOT NULL,
	"benchmark_type" text NOT NULL,
	"benchmark_rate" numeric(6, 3) NOT NULL,
	"spread_min" numeric(6, 3) NOT NULL,
	"spread_max" numeric(6, 3) NOT NULL,
	"effective_rate_min" numeric(6, 3) NOT NULL,
	"effective_rate_max" numeric(6, 3) NOT NULL,
	"announcement_date" date NOT NULL,
	"effective_date" date NOT NULL,
	"verification_status" text DEFAULT 'officially_verified' NOT NULL,
	"source_url" text NOT NULL,
	"notes" text,
	"is_reference_fixture" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rate_history" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"institution_id" uuid NOT NULL,
	"product_id" uuid,
	"announcement_id" uuid,
	"rate_kind" text NOT NULL,
	"label" text NOT NULL,
	"previous_rate" numeric(6, 3),
	"revised_rate" numeric(6, 3) NOT NULL,
	"delta_bps" integer,
	"effective_date" date NOT NULL,
	"verification_status" text NOT NULL,
	"source_url" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rate_products" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"institution_id" uuid NOT NULL,
	"product_type" text NOT NULL,
	"category" text NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rbi_policy_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"repo_rate" numeric(6, 3) NOT NULL,
	"sdf_rate" numeric(6, 3) NOT NULL,
	"msf_rate" numeric(6, 3) NOT NULL,
	"bank_rate" numeric(6, 3) NOT NULL,
	"mpc_stance" text NOT NULL,
	"repo_delta_bps" integer DEFAULT 0 NOT NULL,
	"announcement_date" date NOT NULL,
	"effective_date" date NOT NULL,
	"title" text NOT NULL,
	"summary" text NOT NULL,
	"source_url" text NOT NULL,
	"verification_status" text DEFAULT 'officially_verified' NOT NULL,
	"is_reference_fixture" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "source_checks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"source_name" text NOT NULL,
	"source_url" text NOT NULL,
	"source_type" text NOT NULL,
	"status" text NOT NULL,
	"items_found" integer DEFAULT 0 NOT NULL,
	"items_ingested" integer DEFAULT 0 NOT NULL,
	"error_message" text,
	"checked_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "announcement_sources" ADD CONSTRAINT "announcement_sources_announcement_id_announcements_id_fk" FOREIGN KEY ("announcement_id") REFERENCES "public"."announcements"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "announcements" ADD CONSTRAINT "announcements_institution_id_institutions_id_fk" FOREIGN KEY ("institution_id") REFERENCES "public"."institutions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "borrower_reports" ADD CONSTRAINT "borrower_reports_institution_id_institutions_id_fk" FOREIGN KEY ("institution_id") REFERENCES "public"."institutions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deposit_rates" ADD CONSTRAINT "deposit_rates_institution_id_institutions_id_fk" FOREIGN KEY ("institution_id") REFERENCES "public"."institutions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deposit_rates" ADD CONSTRAINT "deposit_rates_product_id_rate_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."rate_products"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "institution_aliases" ADD CONSTRAINT "institution_aliases_institution_id_institutions_id_fk" FOREIGN KEY ("institution_id") REFERENCES "public"."institutions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lending_benchmarks" ADD CONSTRAINT "lending_benchmarks_institution_id_institutions_id_fk" FOREIGN KEY ("institution_id") REFERENCES "public"."institutions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lending_rates" ADD CONSTRAINT "lending_rates_institution_id_institutions_id_fk" FOREIGN KEY ("institution_id") REFERENCES "public"."institutions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lending_rates" ADD CONSTRAINT "lending_rates_product_id_rate_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."rate_products"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lending_rates" ADD CONSTRAINT "lending_rates_benchmark_id_lending_benchmarks_id_fk" FOREIGN KEY ("benchmark_id") REFERENCES "public"."lending_benchmarks"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rate_history" ADD CONSTRAINT "rate_history_institution_id_institutions_id_fk" FOREIGN KEY ("institution_id") REFERENCES "public"."institutions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rate_history" ADD CONSTRAINT "rate_history_product_id_rate_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."rate_products"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rate_history" ADD CONSTRAINT "rate_history_announcement_id_announcements_id_fk" FOREIGN KEY ("announcement_id") REFERENCES "public"."announcements"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rate_products" ADD CONSTRAINT "rate_products_institution_id_institutions_id_fk" FOREIGN KEY ("institution_id") REFERENCES "public"."institutions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "announcement_sources_ann_idx" ON "announcement_sources" USING btree ("announcement_id");--> statement-breakpoint
CREATE UNIQUE INDEX "announcements_slug_uq" ON "announcements" USING btree ("slug");--> statement-breakpoint
CREATE UNIQUE INDEX "announcements_content_hash_uq" ON "announcements" USING btree ("content_hash");--> statement-breakpoint
CREATE INDEX "announcements_status_date_idx" ON "announcements" USING btree ("verification_status","announcement_date");--> statement-breakpoint
CREATE INDEX "announcements_inst_idx" ON "announcements" USING btree ("institution_id");--> statement-breakpoint
CREATE INDEX "audit_logs_created_idx" ON "audit_logs" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "borrower_reports_inst_status_idx" ON "borrower_reports" USING btree ("institution_id","status");--> statement-breakpoint
CREATE INDEX "borrower_reports_client_created_idx" ON "borrower_reports" USING btree ("client_hash","created_at");--> statement-breakpoint
CREATE INDEX "deposit_rates_inst_cat_idx" ON "deposit_rates" USING btree ("institution_id","deposit_category");--> statement-breakpoint
CREATE INDEX "deposit_rates_tenure_idx" ON "deposit_rates" USING btree ("tenure_min_days","tenure_max_days");--> statement-breakpoint
CREATE UNIQUE INDEX "institution_aliases_alias_uq" ON "institution_aliases" USING btree ("alias");--> statement-breakpoint
CREATE INDEX "institution_aliases_inst_idx" ON "institution_aliases" USING btree ("institution_id");--> statement-breakpoint
CREATE UNIQUE INDEX "institutions_slug_uq" ON "institutions" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "institutions_active_idx" ON "institutions" USING btree ("is_active");--> statement-breakpoint
CREATE INDEX "lending_benchmarks_inst_type_idx" ON "lending_benchmarks" USING btree ("institution_id","benchmark_type");--> statement-breakpoint
CREATE INDEX "lending_rates_inst_cat_idx" ON "lending_rates" USING btree ("institution_id","loan_category");--> statement-breakpoint
CREATE INDEX "lending_rates_eff_date_idx" ON "lending_rates" USING btree ("effective_date");--> statement-breakpoint
CREATE INDEX "rate_history_inst_eff_idx" ON "rate_history" USING btree ("institution_id","effective_date");--> statement-breakpoint
CREATE INDEX "rate_products_inst_cat_idx" ON "rate_products" USING btree ("institution_id","category");--> statement-breakpoint
CREATE INDEX "rbi_policy_events_ann_date_idx" ON "rbi_policy_events" USING btree ("announcement_date");--> statement-breakpoint
CREATE INDEX "rbi_policy_events_eff_date_idx" ON "rbi_policy_events" USING btree ("effective_date");--> statement-breakpoint
CREATE INDEX "source_checks_checked_at_idx" ON "source_checks" USING btree ("checked_at");