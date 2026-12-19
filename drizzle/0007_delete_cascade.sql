ALTER TABLE "app"."audit_logs" DROP CONSTRAINT "audit_logs_actor_staff_id_staff_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."enrollments" DROP CONSTRAINT "enrollments_student_id_students_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."enrollments" DROP CONSTRAINT "enrollments_class_id_classes_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."guardians" DROP CONSTRAINT "guardians_student_id_students_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."roster_imports" DROP CONSTRAINT "roster_imports_created_by_staff_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."staff_class_assignments" DROP CONSTRAINT "staff_class_assignments_staff_id_staff_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."staff_class_assignments" DROP CONSTRAINT "staff_class_assignments_class_id_classes_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."assessment_results" DROP CONSTRAINT "assessment_results_assessment_id_assessments_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."assessment_results" DROP CONSTRAINT "assessment_results_student_id_students_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."assessment_results" DROP CONSTRAINT "assessment_results_updated_by_staff_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."assessments" DROP CONSTRAINT "assessments_class_week_id_class_weeks_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."assignment_status" DROP CONSTRAINT "assignment_status_assignment_id_assignments_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."assignment_status" DROP CONSTRAINT "assignment_status_student_id_students_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."assignment_status" DROP CONSTRAINT "assignment_status_checked_by_staff_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."assignments" DROP CONSTRAINT "assignments_class_id_classes_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."assignments" DROP CONSTRAINT "assignments_assigned_week_id_class_weeks_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."assignments" DROP CONSTRAINT "assignments_student_id_students_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."assignments" DROP CONSTRAINT "assignments_created_by_staff_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."class_weeks" DROP CONSTRAINT "class_weeks_class_id_classes_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."lesson_records" DROP CONSTRAINT "lesson_records_class_week_id_class_weeks_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."lesson_records" DROP CONSTRAINT "lesson_records_student_id_students_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."lesson_records" DROP CONSTRAINT "lesson_records_updated_by_staff_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."feedback_drafts" DROP CONSTRAINT "feedback_drafts_lesson_record_id_lesson_records_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."feedback_drafts" DROP CONSTRAINT "feedback_drafts_written_by_staff_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."feedback_drafts" DROP CONSTRAINT "feedback_drafts_approved_by_staff_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."media_assets" DROP CONSTRAINT "media_assets_class_id_classes_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."media_assets" DROP CONSTRAINT "media_assets_class_week_id_class_weeks_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."media_assets" DROP CONSTRAINT "media_assets_student_id_students_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."media_assets" DROP CONSTRAINT "media_assets_assignment_id_assignments_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."media_assets" DROP CONSTRAINT "media_assets_uploaded_by_staff_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."report_media" DROP CONSTRAINT "report_media_feedback_draft_id_feedback_drafts_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."report_media" DROP CONSTRAINT "report_media_media_asset_id_media_assets_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."report_media" DROP CONSTRAINT "report_media_updated_by_staff_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."share_links" DROP CONSTRAINT "share_links_student_id_students_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."share_links" DROP CONSTRAINT "share_links_created_by_staff_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."share_views" DROP CONSTRAINT "share_views_share_link_id_share_links_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."export_batches" DROP CONSTRAINT "export_batches_class_week_id_class_weeks_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."export_batches" DROP CONSTRAINT "export_batches_exported_by_staff_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."export_batches" DROP CONSTRAINT "export_batches_sent_marked_by_staff_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."export_rows" DROP CONSTRAINT "export_rows_export_batch_id_export_batches_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."export_rows" DROP CONSTRAINT "export_rows_student_id_students_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."export_rows" DROP CONSTRAINT "export_rows_guardian_id_guardians_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."export_rows" DROP CONSTRAINT "export_rows_share_link_id_share_links_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."roster_imports" ALTER COLUMN "created_by" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "app"."assignments" ALTER COLUMN "created_by" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "app"."media_assets" ALTER COLUMN "uploaded_by" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "app"."report_media" ALTER COLUMN "updated_by" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "app"."share_links" ALTER COLUMN "created_by" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "app"."export_batches" ALTER COLUMN "exported_by" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "app"."audit_logs" ADD CONSTRAINT "audit_logs_actor_staff_id_staff_id_fk" FOREIGN KEY ("actor_staff_id") REFERENCES "app"."staff"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."enrollments" ADD CONSTRAINT "enrollments_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "app"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."enrollments" ADD CONSTRAINT "enrollments_class_id_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "app"."classes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."guardians" ADD CONSTRAINT "guardians_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "app"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."roster_imports" ADD CONSTRAINT "roster_imports_created_by_staff_id_fk" FOREIGN KEY ("created_by") REFERENCES "app"."staff"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."staff_class_assignments" ADD CONSTRAINT "staff_class_assignments_staff_id_staff_id_fk" FOREIGN KEY ("staff_id") REFERENCES "app"."staff"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."staff_class_assignments" ADD CONSTRAINT "staff_class_assignments_class_id_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "app"."classes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."assessment_results" ADD CONSTRAINT "assessment_results_assessment_id_assessments_id_fk" FOREIGN KEY ("assessment_id") REFERENCES "app"."assessments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."assessment_results" ADD CONSTRAINT "assessment_results_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "app"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."assessment_results" ADD CONSTRAINT "assessment_results_updated_by_staff_id_fk" FOREIGN KEY ("updated_by") REFERENCES "app"."staff"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."assessments" ADD CONSTRAINT "assessments_class_week_id_class_weeks_id_fk" FOREIGN KEY ("class_week_id") REFERENCES "app"."class_weeks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."assignment_status" ADD CONSTRAINT "assignment_status_assignment_id_assignments_id_fk" FOREIGN KEY ("assignment_id") REFERENCES "app"."assignments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."assignment_status" ADD CONSTRAINT "assignment_status_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "app"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."assignment_status" ADD CONSTRAINT "assignment_status_checked_by_staff_id_fk" FOREIGN KEY ("checked_by") REFERENCES "app"."staff"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."assignments" ADD CONSTRAINT "assignments_class_id_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "app"."classes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."assignments" ADD CONSTRAINT "assignments_assigned_week_id_class_weeks_id_fk" FOREIGN KEY ("assigned_week_id") REFERENCES "app"."class_weeks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."assignments" ADD CONSTRAINT "assignments_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "app"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."assignments" ADD CONSTRAINT "assignments_created_by_staff_id_fk" FOREIGN KEY ("created_by") REFERENCES "app"."staff"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."class_weeks" ADD CONSTRAINT "class_weeks_class_id_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "app"."classes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."lesson_records" ADD CONSTRAINT "lesson_records_class_week_id_class_weeks_id_fk" FOREIGN KEY ("class_week_id") REFERENCES "app"."class_weeks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."lesson_records" ADD CONSTRAINT "lesson_records_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "app"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."lesson_records" ADD CONSTRAINT "lesson_records_updated_by_staff_id_fk" FOREIGN KEY ("updated_by") REFERENCES "app"."staff"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."feedback_drafts" ADD CONSTRAINT "feedback_drafts_lesson_record_id_lesson_records_id_fk" FOREIGN KEY ("lesson_record_id") REFERENCES "app"."lesson_records"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."feedback_drafts" ADD CONSTRAINT "feedback_drafts_written_by_staff_id_fk" FOREIGN KEY ("written_by") REFERENCES "app"."staff"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."feedback_drafts" ADD CONSTRAINT "feedback_drafts_approved_by_staff_id_fk" FOREIGN KEY ("approved_by") REFERENCES "app"."staff"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."media_assets" ADD CONSTRAINT "media_assets_class_id_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "app"."classes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."media_assets" ADD CONSTRAINT "media_assets_class_week_id_class_weeks_id_fk" FOREIGN KEY ("class_week_id") REFERENCES "app"."class_weeks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."media_assets" ADD CONSTRAINT "media_assets_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "app"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."media_assets" ADD CONSTRAINT "media_assets_assignment_id_assignments_id_fk" FOREIGN KEY ("assignment_id") REFERENCES "app"."assignments"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."media_assets" ADD CONSTRAINT "media_assets_uploaded_by_staff_id_fk" FOREIGN KEY ("uploaded_by") REFERENCES "app"."staff"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."report_media" ADD CONSTRAINT "report_media_feedback_draft_id_feedback_drafts_id_fk" FOREIGN KEY ("feedback_draft_id") REFERENCES "app"."feedback_drafts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."report_media" ADD CONSTRAINT "report_media_media_asset_id_media_assets_id_fk" FOREIGN KEY ("media_asset_id") REFERENCES "app"."media_assets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."report_media" ADD CONSTRAINT "report_media_updated_by_staff_id_fk" FOREIGN KEY ("updated_by") REFERENCES "app"."staff"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."share_links" ADD CONSTRAINT "share_links_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "app"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."share_links" ADD CONSTRAINT "share_links_created_by_staff_id_fk" FOREIGN KEY ("created_by") REFERENCES "app"."staff"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."share_views" ADD CONSTRAINT "share_views_share_link_id_share_links_id_fk" FOREIGN KEY ("share_link_id") REFERENCES "app"."share_links"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."export_batches" ADD CONSTRAINT "export_batches_class_week_id_class_weeks_id_fk" FOREIGN KEY ("class_week_id") REFERENCES "app"."class_weeks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."export_batches" ADD CONSTRAINT "export_batches_exported_by_staff_id_fk" FOREIGN KEY ("exported_by") REFERENCES "app"."staff"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."export_batches" ADD CONSTRAINT "export_batches_sent_marked_by_staff_id_fk" FOREIGN KEY ("sent_marked_by") REFERENCES "app"."staff"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."export_rows" ADD CONSTRAINT "export_rows_export_batch_id_export_batches_id_fk" FOREIGN KEY ("export_batch_id") REFERENCES "app"."export_batches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."export_rows" ADD CONSTRAINT "export_rows_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "app"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."export_rows" ADD CONSTRAINT "export_rows_guardian_id_guardians_id_fk" FOREIGN KEY ("guardian_id") REFERENCES "app"."guardians"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."export_rows" ADD CONSTRAINT "export_rows_share_link_id_share_links_id_fk" FOREIGN KEY ("share_link_id") REFERENCES "app"."share_links"("id") ON DELETE cascade ON UPDATE no action;