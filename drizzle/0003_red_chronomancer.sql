CREATE TABLE "app"."feedback_drafts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"lesson_record_id" uuid NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"final_strength" text DEFAULT '' NOT NULL,
	"final_improve" text DEFAULT '' NOT NULL,
	"final_comment" text DEFAULT '' NOT NULL,
	"issues" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"written_by" uuid,
	"approved_by" uuid,
	"approved_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "feedback_drafts_status_valid" CHECK ("app"."feedback_drafts"."status" in ('draft', 'needs_fix', 'approved'))
);
--> statement-breakpoint
ALTER TABLE "app"."feedback_drafts" ADD CONSTRAINT "feedback_drafts_lesson_record_id_lesson_records_id_fk" FOREIGN KEY ("lesson_record_id") REFERENCES "app"."lesson_records"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."feedback_drafts" ADD CONSTRAINT "feedback_drafts_written_by_staff_id_fk" FOREIGN KEY ("written_by") REFERENCES "app"."staff"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."feedback_drafts" ADD CONSTRAINT "feedback_drafts_approved_by_staff_id_fk" FOREIGN KEY ("approved_by") REFERENCES "app"."staff"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "feedback_drafts_lesson_record_idx" ON "app"."feedback_drafts" USING btree ("lesson_record_id");