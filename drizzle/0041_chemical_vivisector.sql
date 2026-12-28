ALTER TABLE "tasks" DROP CONSTRAINT "tasks_notes_length";--> statement-breakpoint
ALTER TABLE "tasks" ADD COLUMN "files" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "tasks" RENAME COLUMN "notes" TO "notes_text";--> statement-breakpoint
ALTER TABLE "tasks" ADD COLUMN "notes" jsonb;--> statement-breakpoint
UPDATE "tasks" SET "notes" = jsonb_build_object('type', 'doc', 'content', (
	SELECT jsonb_agg(
		CASE WHEN line = '' THEN '{"type":"paragraph"}'::jsonb
		ELSE jsonb_build_object('type', 'paragraph', 'content', jsonb_build_array(jsonb_build_object('type', 'text', 'text', line)))
		END
		ORDER BY place
	)
	FROM string_to_table("notes_text", E'\n') WITH ORDINALITY AS lines (line, place)
)) WHERE "notes_text" <> '';--> statement-breakpoint
ALTER TABLE "tasks" DROP COLUMN "notes_text";
