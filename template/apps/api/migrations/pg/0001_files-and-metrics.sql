CREATE TABLE "host_metrics" (
	"id" text PRIMARY KEY NOT NULL,
	"host" text NOT NULL,
	"at" timestamp (3) with time zone NOT NULL,
	"cpu" integer NOT NULL,
	"memory" integer NOT NULL,
	"disk" integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE "files" ADD COLUMN "purpose" text DEFAULT 'file' NOT NULL;--> statement-breakpoint
ALTER TABLE "files" ADD COLUMN "status" text DEFAULT 'ready' NOT NULL;--> statement-breakpoint
ALTER TABLE "files" ADD COLUMN "staff_id" text;--> statement-breakpoint
ALTER TABLE "files" ADD COLUMN "user_id" text;--> statement-breakpoint
CREATE INDEX "host_metrics_host_at_idx" ON "host_metrics" USING btree ("host","at");