ALTER TABLE "tasks" ADD COLUMN "page_id" uuid;--> statement-breakpoint
ALTER TABLE "tasks" ADD COLUMN "block_id" uuid;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_page_fk" FOREIGN KEY ("page_id","user_id") REFERENCES "public"."pages"("id","user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "tasks_page_id_idx" ON "tasks" USING btree ("page_id");--> statement-breakpoint
CREATE INDEX "tasks_block_id_idx" ON "tasks" USING btree ("block_id");