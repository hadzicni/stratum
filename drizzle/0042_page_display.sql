ALTER TABLE "pages" ADD COLUMN "is_wide" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "pages" ADD COLUMN "is_locked" boolean DEFAULT false NOT NULL;