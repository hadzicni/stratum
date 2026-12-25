CREATE TABLE "page_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"page_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"content" jsonb NOT NULL,
	"file_ids" jsonb GENERATED ALWAYS AS (jsonb_path_query_array(content, 'strict $.** ? (@.type == "image" || @.type == "file").attrs.id')) STORED,
	"words" integer NOT NULL,
	"edited_at" timestamp with time zone NOT NULL,
	"kept_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "page_versions" ADD CONSTRAINT "page_versions_page_fk" FOREIGN KEY ("page_id","user_id") REFERENCES "public"."pages"("id","user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "page_versions_page_id_kept_at_idx" ON "page_versions" USING btree ("page_id","kept_at");