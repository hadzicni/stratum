ALTER TABLE "statuses" ADD COLUMN "task_limit" smallint;--> statement-breakpoint
ALTER TABLE "statuses" ADD COLUMN "folded" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "todo_limit" smallint;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "todo_folded" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "done_folded" boolean DEFAULT false NOT NULL;