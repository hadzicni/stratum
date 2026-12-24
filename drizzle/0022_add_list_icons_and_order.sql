ALTER TABLE "lists" ADD COLUMN "icon" text;--> statement-breakpoint
ALTER TABLE "lists" ADD COLUMN "position" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "lists" ADD CONSTRAINT "lists_icon_length" CHECK (char_length("lists"."icon") between 1 and 16);