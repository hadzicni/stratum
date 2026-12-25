CREATE TABLE "weekly_numbers" (
	"week" date PRIMARY KEY NOT NULL,
	"registered" integer DEFAULT 0 NOT NULL,
	"active" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "active_week" date;