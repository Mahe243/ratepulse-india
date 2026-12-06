ALTER TABLE "lending_rates" ALTER COLUMN "spread_min" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "lending_rates" ALTER COLUMN "spread_max" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "lending_rates" ALTER COLUMN "effective_rate_min" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "lending_rates" ALTER COLUMN "effective_rate_max" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "deposit_rates" ADD COLUMN "source_evidence" text;--> statement-breakpoint
ALTER TABLE "lending_benchmarks" ADD COLUMN "source_evidence" text;--> statement-breakpoint
ALTER TABLE "lending_rates" ADD COLUMN "source_evidence" text;--> statement-breakpoint
ALTER TABLE "rbi_policy_events" ADD COLUMN "source_evidence" text;