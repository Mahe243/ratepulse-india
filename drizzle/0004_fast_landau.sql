CREATE TABLE "bank_source_monitors" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"institution_id" uuid NOT NULL,
	"product_category" text NOT NULL,
	"source_type" text NOT NULL,
	"source_name" text NOT NULL,
	"source_url" text NOT NULL,
	"monitoring_enabled" boolean DEFAULT true NOT NULL,
	"last_attempted_at" timestamp with time zone,
	"last_successful_at" timestamp with time zone,
	"last_error" text,
	"last_content_hash" text,
	"latest_snapshot_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "feedback_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"context" text NOT NULL,
	"helpful" boolean NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "source_snapshots" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"institution_id" uuid,
	"product_category" text,
	"source_type" text NOT NULL,
	"source_url" text NOT NULL,
	"retrieved_at" timestamp with time zone DEFAULT now() NOT NULL,
	"retrieval_status" text NOT NULL,
	"http_status" integer,
	"content_type" text,
	"content_excerpt" text,
	"content_hash" text,
	"error_message" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "deposit_rates" ADD COLUMN "quoted_text" text;--> statement-breakpoint
ALTER TABLE "deposit_rates" ADD COLUMN "snapshot_id" uuid;--> statement-breakpoint
ALTER TABLE "lending_benchmarks" ADD COLUMN "quoted_text" text;--> statement-breakpoint
ALTER TABLE "lending_benchmarks" ADD COLUMN "snapshot_id" uuid;--> statement-breakpoint
ALTER TABLE "lending_rates" ADD COLUMN "quoted_text" text;--> statement-breakpoint
ALTER TABLE "lending_rates" ADD COLUMN "snapshot_id" uuid;--> statement-breakpoint
ALTER TABLE "rbi_policy_events" ADD COLUMN "quoted_text" text;--> statement-breakpoint
ALTER TABLE "rbi_policy_events" ADD COLUMN "snapshot_id" uuid;--> statement-breakpoint
ALTER TABLE "bank_source_monitors" ADD CONSTRAINT "bank_source_monitors_institution_id_institutions_id_fk" FOREIGN KEY ("institution_id") REFERENCES "public"."institutions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bank_source_monitors" ADD CONSTRAINT "bank_source_monitors_latest_snapshot_id_source_snapshots_id_fk" FOREIGN KEY ("latest_snapshot_id") REFERENCES "public"."source_snapshots"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "source_snapshots" ADD CONSTRAINT "source_snapshots_institution_id_institutions_id_fk" FOREIGN KEY ("institution_id") REFERENCES "public"."institutions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "bank_source_monitors_inst_prod_url_uq" ON "bank_source_monitors" USING btree ("institution_id","product_category","source_url");--> statement-breakpoint
CREATE INDEX "feedback_events_created_idx" ON "feedback_events" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "source_snapshots_inst_prod_idx" ON "source_snapshots" USING btree ("institution_id","product_category");--> statement-breakpoint
CREATE INDEX "source_snapshots_retrieved_idx" ON "source_snapshots" USING btree ("retrieved_at");