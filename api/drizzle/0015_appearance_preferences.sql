ALTER TABLE "user_settings" ADD COLUMN "locale" varchar(5);--> statement-breakpoint
ALTER TABLE "user_settings" ADD COLUMN "reduce_motion" boolean DEFAULT false NOT NULL;