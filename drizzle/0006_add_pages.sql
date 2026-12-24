CREATE TABLE "pages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"parent_id" uuid,
	"title" text DEFAULT '' NOT NULL,
	"icon" text,
	"position" integer DEFAULT 0 NOT NULL,
	"favorited_at" timestamp with time zone,
	"deleted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pages_id_user_id_key" UNIQUE("id","user_id"),
	CONSTRAINT "pages_title_length" CHECK (char_length("pages"."title") <= 200),
	CONSTRAINT "pages_icon_length" CHECK (char_length("pages"."icon") between 1 and 16)
);
--> statement-breakpoint
ALTER TABLE "pages" ADD CONSTRAINT "pages_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pages" ADD CONSTRAINT "pages_parent_fk" FOREIGN KEY ("parent_id","user_id") REFERENCES "public"."pages"("id","user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "pages_user_id_parent_id_idx" ON "pages" USING btree ("user_id","parent_id");