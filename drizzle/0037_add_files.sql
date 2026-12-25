CREATE TABLE "files" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"type" text,
	"data" "bytea" NOT NULL,
	"unused_since" timestamp with time zone DEFAULT now(),
	CONSTRAINT "files_name_length" CHECK (char_length("files"."name") between 1 and 200),
	CONSTRAINT "files_size" CHECK (octet_length("files"."data") between 1 and 10000000)
);
--> statement-breakpoint
ALTER TABLE "pages" ADD COLUMN "file_ids" jsonb GENERATED ALWAYS AS (jsonb_path_query_array(content, 'strict $.** ? (@.type == "image" || @.type == "file").attrs.id')) STORED;--> statement-breakpoint
ALTER TABLE "templates" ADD COLUMN "file_ids" jsonb GENERATED ALWAYS AS (jsonb_path_query_array(content, 'strict $.** ? (@.type == "image" || @.type == "file").attrs.id')) STORED;--> statement-breakpoint
ALTER TABLE "files" ADD CONSTRAINT "files_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "files_user_id_idx" ON "files" USING btree ("user_id");