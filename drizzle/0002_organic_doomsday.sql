CREATE TABLE "app"."assessment_results" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"assessment_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"score" numeric(6, 2) NOT NULL,
	"updated_by" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "assessment_results_score_nonnegative" CHECK ("app"."assessment_results"."score" >= 0)
);
--> statement-breakpoint
CREATE TABLE "app"."assessments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"class_week_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"title" text,
	"max_score" numeric(6, 2) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "assessments_kind_valid" CHECK ("app"."assessments"."kind" in ('vocab', 'reading', 'writing')),
	CONSTRAINT "assessments_max_score_positive" CHECK ("app"."assessments"."max_score" > 0)
);
--> statement-breakpoint
CREATE TABLE "app"."assignment_status" (
	"assignment_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"done" boolean NOT NULL,
	"checked_by" uuid,
	"checked_at" timestamp with time zone,
	CONSTRAINT "assignment_status_assignment_id_student_id_pk" PRIMARY KEY("assignment_id","student_id")
);
--> statement-breakpoint
CREATE TABLE "app"."assignments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"class_id" uuid NOT NULL,
	"assigned_week_id" uuid NOT NULL,
	"due_date" date NOT NULL,
	"kind" text NOT NULL,
	"title" text NOT NULL,
	"student_id" uuid,
	"created_by" uuid NOT NULL,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "assignments_kind_valid" CHECK ("app"."assignments"."kind" in ('reading', 'exercise', 'rewrite', 'other'))
);
--> statement-breakpoint
CREATE TABLE "app"."class_weeks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"class_id" uuid NOT NULL,
	"date" date NOT NULL,
	"topic" text,
	"topic_note" text,
	"home_question" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "app"."lesson_records" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"class_week_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"attendance" text DEFAULT 'present' NOT NULL,
	"memo" text DEFAULT '' NOT NULL,
	"memo_updated_at" timestamp with time zone,
	"updated_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "lesson_records_attendance_valid" CHECK ("app"."lesson_records"."attendance" in ('present', 'late', 'absent'))
);
--> statement-breakpoint
ALTER TABLE "app"."assessment_results" ADD CONSTRAINT "assessment_results_assessment_id_assessments_id_fk" FOREIGN KEY ("assessment_id") REFERENCES "app"."assessments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."assessment_results" ADD CONSTRAINT "assessment_results_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "app"."students"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."assessment_results" ADD CONSTRAINT "assessment_results_updated_by_staff_id_fk" FOREIGN KEY ("updated_by") REFERENCES "app"."staff"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."assessments" ADD CONSTRAINT "assessments_class_week_id_class_weeks_id_fk" FOREIGN KEY ("class_week_id") REFERENCES "app"."class_weeks"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."assignment_status" ADD CONSTRAINT "assignment_status_assignment_id_assignments_id_fk" FOREIGN KEY ("assignment_id") REFERENCES "app"."assignments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."assignment_status" ADD CONSTRAINT "assignment_status_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "app"."students"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."assignment_status" ADD CONSTRAINT "assignment_status_checked_by_staff_id_fk" FOREIGN KEY ("checked_by") REFERENCES "app"."staff"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."assignments" ADD CONSTRAINT "assignments_class_id_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "app"."classes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."assignments" ADD CONSTRAINT "assignments_assigned_week_id_class_weeks_id_fk" FOREIGN KEY ("assigned_week_id") REFERENCES "app"."class_weeks"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."assignments" ADD CONSTRAINT "assignments_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "app"."students"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."assignments" ADD CONSTRAINT "assignments_created_by_staff_id_fk" FOREIGN KEY ("created_by") REFERENCES "app"."staff"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."class_weeks" ADD CONSTRAINT "class_weeks_class_id_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "app"."classes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."lesson_records" ADD CONSTRAINT "lesson_records_class_week_id_class_weeks_id_fk" FOREIGN KEY ("class_week_id") REFERENCES "app"."class_weeks"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."lesson_records" ADD CONSTRAINT "lesson_records_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "app"."students"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."lesson_records" ADD CONSTRAINT "lesson_records_updated_by_staff_id_fk" FOREIGN KEY ("updated_by") REFERENCES "app"."staff"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "assessment_results_assessment_student_idx" ON "app"."assessment_results" USING btree ("assessment_id","student_id");--> statement-breakpoint
CREATE UNIQUE INDEX "assessments_week_vocab_idx" ON "app"."assessments" USING btree ("class_week_id","kind") WHERE "app"."assessments"."kind" = 'vocab';--> statement-breakpoint
CREATE INDEX "assignments_class_due_idx" ON "app"."assignments" USING btree ("class_id","due_date");--> statement-breakpoint
CREATE UNIQUE INDEX "class_weeks_class_date_idx" ON "app"."class_weeks" USING btree ("class_id","date");--> statement-breakpoint
CREATE UNIQUE INDEX "lesson_records_week_student_idx" ON "app"."lesson_records" USING btree ("class_week_id","student_id");