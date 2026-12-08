CREATE TABLE "task_types" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"project_id" uuid NOT NULL,
	"name" text NOT NULL,
	"color" text NOT NULL,
	"icon" text NOT NULL,
	CONSTRAINT "task_types_name_length" CHECK (char_length("task_types"."name") between 1 and 50),
	CONSTRAINT "task_types_color" CHECK ("task_types"."color" in ('blue', 'teal', 'green', 'amber', 'red', 'purple')),
	CONSTRAINT "task_types_icon" CHECK ("task_types"."icon" in ('square-check', 'bug', 'bookmark', 'lightbulb', 'zap', 'flag', 'star', 'wrench', 'file-text', 'rocket', 'flask-conical', 'sparkles'))
);
--> statement-breakpoint
ALTER TABLE "tasks" ADD COLUMN "type_id" uuid NOT NULL;--> statement-breakpoint
ALTER TABLE "task_types" ADD CONSTRAINT "task_types_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_types" ADD CONSTRAINT "task_types_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_types" ADD CONSTRAINT "task_types_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "task_types_project_name_unique" ON "task_types" USING btree ("project_id",lower("name"));--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_type_id_task_types_id_fk" FOREIGN KEY ("type_id") REFERENCES "public"."task_types"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "tasks_type_id" ON "tasks" USING btree ("type_id");