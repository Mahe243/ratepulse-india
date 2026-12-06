CREATE TABLE "page_visits" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"visit_date" date NOT NULL,
	"path" text NOT NULL,
	"visitor_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "page_visits_date_path_idx" ON "page_visits" USING btree ("visit_date","path");--> statement-breakpoint
CREATE INDEX "page_visits_date_visitor_idx" ON "page_visits" USING btree ("visit_date","visitor_hash");