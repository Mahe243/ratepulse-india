ALTER TABLE "announcements" ADD COLUMN "event_cluster_key" text;--> statement-breakpoint
ALTER TABLE "announcements" ADD COLUMN "canonical_event_id" uuid;--> statement-breakpoint
ALTER TABLE "deposit_rates" ADD COLUMN "verification_method" text DEFAULT 'official_circular' NOT NULL;--> statement-breakpoint
ALTER TABLE "deposit_rates" ADD COLUMN "verified_by" text;--> statement-breakpoint
ALTER TABLE "deposit_rates" ADD COLUMN "last_checked_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "lending_benchmarks" ADD COLUMN "verification_method" text DEFAULT 'official_circular' NOT NULL;--> statement-breakpoint
ALTER TABLE "lending_benchmarks" ADD COLUMN "verified_by" text;--> statement-breakpoint
ALTER TABLE "lending_benchmarks" ADD COLUMN "last_checked_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "lending_rates" ADD COLUMN "verification_method" text DEFAULT 'official_circular' NOT NULL;--> statement-breakpoint
ALTER TABLE "lending_rates" ADD COLUMN "verified_by" text;--> statement-breakpoint
ALTER TABLE "lending_rates" ADD COLUMN "last_checked_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "source_checks" ADD COLUMN "institution_id" uuid;--> statement-breakpoint
ALTER TABLE "source_checks" ADD COLUMN "product_category" text;--> statement-breakpoint
ALTER TABLE "source_checks" ADD COLUMN "rbi_event_id" uuid;--> statement-breakpoint
ALTER TABLE "source_checks" ADD CONSTRAINT "source_checks_institution_id_institutions_id_fk" FOREIGN KEY ("institution_id") REFERENCES "public"."institutions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "source_checks" ADD CONSTRAINT "source_checks_rbi_event_id_rbi_policy_events_id_fk" FOREIGN KEY ("rbi_event_id") REFERENCES "public"."rbi_policy_events"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "source_checks_inst_prod_idx" ON "source_checks" USING btree ("institution_id","product_category");