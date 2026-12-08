CREATE TABLE "workflow_states" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"type_id" uuid NOT NULL,
	"state_id" uuid NOT NULL,
	"is_start" boolean DEFAULT false NOT NULL,
	CONSTRAINT "workflow_states_type_state" UNIQUE("type_id","state_id")
);
--> statement-breakpoint
CREATE TABLE "workflow_transitions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"type_id" uuid NOT NULL,
	"from_state_id" uuid NOT NULL,
	"to_state_id" uuid NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	CONSTRAINT "workflow_transitions_type_from_to" UNIQUE("type_id","from_state_id","to_state_id"),
	CONSTRAINT "workflow_transitions_two_states" CHECK ("workflow_transitions"."from_state_id" <> "workflow_transitions"."to_state_id"),
	CONSTRAINT "workflow_transitions_description_length" CHECK (char_length("workflow_transitions"."description") <= 500)
);
--> statement-breakpoint
ALTER TABLE "task_states" DROP CONSTRAINT "task_states_default_is_open";--> statement-breakpoint
DROP INDEX "task_states_project_default_unique";--> statement-breakpoint
ALTER TABLE "task_types" ADD COLUMN "description" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "workflow_states" ADD CONSTRAINT "workflow_states_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workflow_states" ADD CONSTRAINT "workflow_states_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workflow_states" ADD CONSTRAINT "workflow_states_type_id_task_types_id_fk" FOREIGN KEY ("type_id") REFERENCES "public"."task_types"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workflow_states" ADD CONSTRAINT "workflow_states_state_id_task_states_id_fk" FOREIGN KEY ("state_id") REFERENCES "public"."task_states"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workflow_transitions" ADD CONSTRAINT "workflow_transitions_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workflow_transitions" ADD CONSTRAINT "workflow_transitions_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workflow_transitions" ADD CONSTRAINT "workflow_transitions_from_state" FOREIGN KEY ("type_id","from_state_id") REFERENCES "public"."workflow_states"("type_id","state_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workflow_transitions" ADD CONSTRAINT "workflow_transitions_to_state" FOREIGN KEY ("type_id","to_state_id") REFERENCES "public"."workflow_states"("type_id","state_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "workflow_states_state_id" ON "workflow_states" USING btree ("state_id");--> statement-breakpoint
CREATE UNIQUE INDEX "workflow_states_type_start_unique" ON "workflow_states" USING btree ("type_id") WHERE "workflow_states"."is_start";--> statement-breakpoint
CREATE INDEX "workflow_transitions_type_to" ON "workflow_transitions" USING btree ("type_id","to_state_id");--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_workflow_state" FOREIGN KEY ("type_id","state_id") REFERENCES "public"."workflow_states"("type_id","state_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_states" DROP COLUMN "is_default";--> statement-breakpoint
ALTER TABLE "task_types" ADD CONSTRAINT "task_types_description_length" CHECK (char_length("task_types"."description") <= 500);