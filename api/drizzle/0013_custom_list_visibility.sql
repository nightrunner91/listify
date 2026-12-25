ALTER TABLE "custom_lists" ADD COLUMN "is_public" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
UPDATE "custom_lists" SET "is_public" = true;
