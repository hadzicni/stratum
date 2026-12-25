CREATE TABLE "server_settings" (
	"id" boolean PRIMARY KEY DEFAULT true NOT NULL,
	"sign_up_open" boolean DEFAULT false NOT NULL,
	CONSTRAINT "server_settings_one_row" CHECK ("server_settings"."id")
);
--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "is_admin" boolean DEFAULT false NOT NULL;