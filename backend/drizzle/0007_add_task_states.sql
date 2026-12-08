CREATE TABLE "task_states" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"project_id" uuid NOT NULL,
	"name" text NOT NULL,
	"type" text NOT NULL,
	"is_default" boolean DEFAULT false NOT NULL,
	CONSTRAINT "task_states_name_length" CHECK (char_length("task_states"."name") between 1 and 50),
	CONSTRAINT "task_states_type" CHECK ("task_states"."type" in ('open', 'in_progress', 'done')),
	CONSTRAINT "task_states_default_is_open" CHECK (not "task_states"."is_default" or "task_states"."type" = 'open')
);
--> statement-breakpoint
ALTER TABLE "tasks" ADD COLUMN "state_id" uuid NOT NULL;--> statement-breakpoint
ALTER TABLE "task_states" ADD CONSTRAINT "task_states_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_states" ADD CONSTRAINT "task_states_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_states" ADD CONSTRAINT "task_states_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "task_states_project_name_unique" ON "task_states" USING btree ("project_id",lower("name"));--> statement-breakpoint
CREATE UNIQUE INDEX "task_states_project_default_unique" ON "task_states" USING btree ("project_id") WHERE "task_states"."is_default";--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_state_id_task_states_id_fk" FOREIGN KEY ("state_id") REFERENCES "public"."task_states"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "tasks_state_id" ON "tasks" USING btree ("state_id");