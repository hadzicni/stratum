ALTER TABLE "tasks" ADD COLUMN "repeat" text;--> statement-breakpoint
ALTER TABLE "tasks" ADD COLUMN "repeat_start" date;--> statement-breakpoint
ALTER TABLE "tasks" ADD COLUMN "repeat_of" uuid;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_repeat_of_tasks_id_fk" FOREIGN KEY ("repeat_of") REFERENCES "public"."tasks"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_repeat_of_key" UNIQUE("repeat_of");--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_repeat" CHECK ("tasks"."repeat" in ('daily', 'weekly', 'monthly', 'yearly'));