CREATE TABLE "recent_items" (
	"user_id" uuid NOT NULL,
	"item" text NOT NULL,
	"used_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "recent_items_user_id_item_pk" PRIMARY KEY("user_id","item"),
	CONSTRAINT "recent_items_item_length" CHECK (char_length("recent_items"."item") between 1 and 100)
);
--> statement-breakpoint
ALTER TABLE "recent_items" ADD CONSTRAINT "recent_items_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;