ALTER TABLE "pages" ADD COLUMN "content" jsonb;--> statement-breakpoint
ALTER TABLE "pages" ADD COLUMN "content_text" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "pages" ADD COLUMN "revision" integer DEFAULT 0 NOT NULL;