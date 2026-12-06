ALTER TABLE "deposit_rates" ADD COLUMN "validity_date" date;--> statement-breakpoint
ALTER TABLE "deposit_rates" ADD COLUMN "previous_rate" numeric(6, 3);--> statement-breakpoint
ALTER TABLE "deposit_rates" ADD COLUMN "source_type" text DEFAULT 'press_release' NOT NULL;--> statement-breakpoint
ALTER TABLE "deposit_rates" ADD COLUMN "content_hash" text;--> statement-breakpoint
ALTER TABLE "lending_benchmarks" ADD COLUMN "source_type" text DEFAULT 'press_release' NOT NULL;--> statement-breakpoint
ALTER TABLE "lending_benchmarks" ADD COLUMN "content_hash" text;--> statement-breakpoint
ALTER TABLE "lending_rates" ADD COLUMN "previous_rate" numeric(6, 3);--> statement-breakpoint
ALTER TABLE "lending_rates" ADD COLUMN "is_repo_linked" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "lending_rates" ADD COLUMN "benchmark_linked_repo_rate" numeric(6, 3);--> statement-breakpoint
ALTER TABLE "lending_rates" ADD COLUMN "validity_date" date;--> statement-breakpoint
ALTER TABLE "lending_rates" ADD COLUMN "source_type" text DEFAULT 'press_release' NOT NULL;--> statement-breakpoint
ALTER TABLE "lending_rates" ADD COLUMN "content_hash" text;--> statement-breakpoint
ALTER TABLE "rbi_policy_events" ADD COLUMN "source_type" text DEFAULT 'press_release' NOT NULL;--> statement-breakpoint
ALTER TABLE "rbi_policy_events" ADD COLUMN "content_hash" text;--> statement-breakpoint
ALTER TABLE "source_checks" ADD COLUMN "content_hash" text;