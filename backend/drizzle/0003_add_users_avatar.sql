ALTER TABLE "users" ADD COLUMN "avatar_icon" text DEFAULT 'user' NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "avatar_color" text DEFAULT 'blue' NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_avatar_icon" CHECK ("users"."avatar_icon" in ('user', 'smile', 'cat', 'dog', 'bird', 'rocket', 'star', 'heart', 'leaf', 'coffee', 'ghost', 'zap'));--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_avatar_color" CHECK ("users"."avatar_color" in ('blue', 'teal', 'green', 'amber', 'red', 'purple'));