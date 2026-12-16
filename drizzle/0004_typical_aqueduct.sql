CREATE TABLE "app"."media_assets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"branch_id" uuid NOT NULL,
	"class_id" uuid NOT NULL,
	"class_week_id" uuid NOT NULL,
	"student_id" uuid,
	"kind" text NOT NULL,
	"stage" text,
	"assignment_id" uuid,
	"key_original" text NOT NULL,
	"key_display" text NOT NULL,
	"key_thumb" text NOT NULL,
	"width" integer NOT NULL,
	"height" integer NOT NULL,
	"bytes" integer NOT NULL,
	"correction_notes" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"caption" text,
	"uploaded_by" uuid NOT NULL,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "media_assets_kind_valid" CHECK ("app"."media_assets"."kind" in ('correction', 'worksheet', 'board', 'other')),
	CONSTRAINT "media_assets_stage_valid" CHECK ("app"."media_assets"."stage" is null or "app"."media_assets"."stage" in ('draft', 'marked', 'final')),
	CONSTRAINT "media_assets_correction_stage_required" CHECK ("app"."media_assets"."kind" <> 'correction' or "app"."media_assets"."stage" is not null)
);
--> statement-breakpoint
CREATE TABLE "app"."report_media" (
	"feedback_draft_id" uuid NOT NULL,
	"media_asset_id" uuid NOT NULL,
	"included" boolean NOT NULL,
	"updated_by" uuid NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "report_media_feedback_draft_id_media_asset_id_pk" PRIMARY KEY("feedback_draft_id","media_asset_id")
);
--> statement-breakpoint
CREATE TABLE "app"."share_links" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"target_type" text NOT NULL,
	"target_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "share_links_token_hash_unique" UNIQUE("token_hash"),
	CONSTRAINT "share_links_target_type_valid" CHECK ("app"."share_links"."target_type" in ('weekly', 'monthly'))
);
--> statement-breakpoint
CREATE TABLE "app"."share_views" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"share_link_id" uuid NOT NULL,
	"viewed_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "app"."export_batches" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"branch_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"class_week_id" uuid,
	"month" text,
	"row_count" integer NOT NULL,
	"exported_by" uuid NOT NULL,
	"exported_at" timestamp with time zone DEFAULT now() NOT NULL,
	"sent_marked_by" uuid,
	"sent_marked_at" timestamp with time zone,
	CONSTRAINT "export_batches_kind_valid" CHECK ("app"."export_batches"."kind" in ('weekly', 'monthly'))
);
--> statement-breakpoint
CREATE TABLE "app"."export_rows" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"export_batch_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"guardian_id" uuid NOT NULL,
	"share_link_id" uuid NOT NULL
);
--> statement-breakpoint
ALTER TABLE "app"."media_assets" ADD CONSTRAINT "media_assets_branch_id_branches_id_fk" FOREIGN KEY ("branch_id") REFERENCES "app"."branches"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."media_assets" ADD CONSTRAINT "media_assets_class_id_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "app"."classes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."media_assets" ADD CONSTRAINT "media_assets_class_week_id_class_weeks_id_fk" FOREIGN KEY ("class_week_id") REFERENCES "app"."class_weeks"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."media_assets" ADD CONSTRAINT "media_assets_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "app"."students"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."media_assets" ADD CONSTRAINT "media_assets_assignment_id_assignments_id_fk" FOREIGN KEY ("assignment_id") REFERENCES "app"."assignments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."media_assets" ADD CONSTRAINT "media_assets_uploaded_by_staff_id_fk" FOREIGN KEY ("uploaded_by") REFERENCES "app"."staff"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."report_media" ADD CONSTRAINT "report_media_feedback_draft_id_feedback_drafts_id_fk" FOREIGN KEY ("feedback_draft_id") REFERENCES "app"."feedback_drafts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."report_media" ADD CONSTRAINT "report_media_media_asset_id_media_assets_id_fk" FOREIGN KEY ("media_asset_id") REFERENCES "app"."media_assets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."report_media" ADD CONSTRAINT "report_media_updated_by_staff_id_fk" FOREIGN KEY ("updated_by") REFERENCES "app"."staff"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."share_links" ADD CONSTRAINT "share_links_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "app"."students"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."share_links" ADD CONSTRAINT "share_links_created_by_staff_id_fk" FOREIGN KEY ("created_by") REFERENCES "app"."staff"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."share_views" ADD CONSTRAINT "share_views_share_link_id_share_links_id_fk" FOREIGN KEY ("share_link_id") REFERENCES "app"."share_links"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."export_batches" ADD CONSTRAINT "export_batches_branch_id_branches_id_fk" FOREIGN KEY ("branch_id") REFERENCES "app"."branches"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."export_batches" ADD CONSTRAINT "export_batches_class_week_id_class_weeks_id_fk" FOREIGN KEY ("class_week_id") REFERENCES "app"."class_weeks"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."export_batches" ADD CONSTRAINT "export_batches_exported_by_staff_id_fk" FOREIGN KEY ("exported_by") REFERENCES "app"."staff"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."export_batches" ADD CONSTRAINT "export_batches_sent_marked_by_staff_id_fk" FOREIGN KEY ("sent_marked_by") REFERENCES "app"."staff"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."export_rows" ADD CONSTRAINT "export_rows_export_batch_id_export_batches_id_fk" FOREIGN KEY ("export_batch_id") REFERENCES "app"."export_batches"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."export_rows" ADD CONSTRAINT "export_rows_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "app"."students"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."export_rows" ADD CONSTRAINT "export_rows_guardian_id_guardians_id_fk" FOREIGN KEY ("guardian_id") REFERENCES "app"."guardians"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."export_rows" ADD CONSTRAINT "export_rows_share_link_id_share_links_id_fk" FOREIGN KEY ("share_link_id") REFERENCES "app"."share_links"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "media_assets_week_student_idx" ON "app"."media_assets" USING btree ("class_week_id","student_id");