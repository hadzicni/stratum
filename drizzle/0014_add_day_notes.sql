ALTER TABLE "pages" ADD COLUMN "day" date;--> statement-breakpoint
CREATE UNIQUE INDEX "pages_user_id_day_idx" ON "pages" USING btree ("user_id","day");