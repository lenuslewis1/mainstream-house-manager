CREATE TABLE "pomaa_chats" (
	"id" text PRIMARY KEY NOT NULL,
	"owner_id" text NOT NULL,
	"title" text NOT NULL,
	"messages" text NOT NULL,
	"updated_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE INDEX "pomaa_chats_owner_updated_idx" ON "pomaa_chats" USING btree ("owner_id","updated_at");