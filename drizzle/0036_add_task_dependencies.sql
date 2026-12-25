ALTER TABLE "tasks" ADD CONSTRAINT "tasks_id_user_id_key" UNIQUE("id","user_id");--> statement-breakpoint
CREATE TABLE "task_dependencies" (
	"user_id" uuid NOT NULL,
	"task_id" uuid NOT NULL,
	"waits_for_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "task_dependencies_task_id_waits_for_id_pk" PRIMARY KEY("task_id","waits_for_id"),
	CONSTRAINT "task_dependencies_not_itself" CHECK ("task_dependencies"."task_id" <> "task_dependencies"."waits_for_id")
);
--> statement-breakpoint
ALTER TABLE "task_dependencies" ADD CONSTRAINT "task_dependencies_task_fk" FOREIGN KEY ("task_id","user_id") REFERENCES "public"."tasks"("id","user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_dependencies" ADD CONSTRAINT "task_dependencies_waits_for_fk" FOREIGN KEY ("waits_for_id","user_id") REFERENCES "public"."tasks"("id","user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "task_dependencies_waits_for_id_idx" ON "task_dependencies" USING btree ("waits_for_id");
