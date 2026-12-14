CREATE TABLE "app"."classes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"branch_id" uuid NOT NULL,
	"name" text NOT NULL,
	"grade" text NOT NULL,
	"weekday" smallint NOT NULL,
	"start_time" time,
	"end_time" time,
	"track" text NOT NULL,
	"classday_label" text,
	"active" boolean DEFAULT true NOT NULL,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "classes_weekday_range" CHECK ("app"."classes"."weekday" between 0 and 6),
	CONSTRAINT "classes_track_valid" CHECK ("app"."classes"."track" in ('독해반', '논리반'))
);
--> statement-breakpoint
CREATE TABLE "app"."enrollments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"class_id" uuid NOT NULL,
	"start_date" date NOT NULL,
	"end_date" date
);
--> statement-breakpoint
CREATE TABLE "app"."guardians" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"name" text,
	"relation" text,
	"phone" text NOT NULL,
	"is_primary" boolean DEFAULT false NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "guardians_relation_valid" CHECK ("app"."guardians"."relation" is null or "app"."guardians"."relation" in ('모', '부', '기타'))
);
--> statement-breakpoint
CREATE TABLE "app"."roster_imports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"branch_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"created_by" uuid NOT NULL,
	"file_name" text NOT NULL,
	"course_slot" jsonb,
	"mapping" jsonb,
	"rows" jsonb,
	"summary" jsonb,
	"status" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"applied_at" timestamp with time zone,
	CONSTRAINT "roster_imports_kind_valid" CHECK ("app"."roster_imports"."kind" in ('courses', 'roster')),
	CONSTRAINT "roster_imports_status_valid" CHECK ("app"."roster_imports"."status" in ('preview', 'applied', 'cancelled'))
);
--> statement-breakpoint
CREATE TABLE "app"."staff_class_assignments" (
	"staff_id" uuid NOT NULL,
	"class_id" uuid NOT NULL,
	CONSTRAINT "staff_class_assignments_staff_id_class_id_pk" PRIMARY KEY("staff_id","class_id")
);
--> statement-breakpoint
CREATE TABLE "app"."students" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"branch_id" uuid NOT NULL,
	"name" text NOT NULL,
	"given_name" text NOT NULL,
	"grade" text NOT NULL,
	"school" text,
	"status" text DEFAULT 'enrolled' NOT NULL,
	"spectrum_student_id" text,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "students_status_valid" CHECK ("app"."students"."status" in ('enrolled', 'paused', 'left'))
);
--> statement-breakpoint
ALTER TABLE "app"."classes" ADD CONSTRAINT "classes_branch_id_branches_id_fk" FOREIGN KEY ("branch_id") REFERENCES "app"."branches"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."enrollments" ADD CONSTRAINT "enrollments_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "app"."students"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."enrollments" ADD CONSTRAINT "enrollments_class_id_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "app"."classes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."guardians" ADD CONSTRAINT "guardians_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "app"."students"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."roster_imports" ADD CONSTRAINT "roster_imports_branch_id_branches_id_fk" FOREIGN KEY ("branch_id") REFERENCES "app"."branches"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."roster_imports" ADD CONSTRAINT "roster_imports_created_by_staff_id_fk" FOREIGN KEY ("created_by") REFERENCES "app"."staff"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."staff_class_assignments" ADD CONSTRAINT "staff_class_assignments_staff_id_staff_id_fk" FOREIGN KEY ("staff_id") REFERENCES "app"."staff"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."staff_class_assignments" ADD CONSTRAINT "staff_class_assignments_class_id_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "app"."classes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."students" ADD CONSTRAINT "students_branch_id_branches_id_fk" FOREIGN KEY ("branch_id") REFERENCES "app"."branches"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "classes_branch_classday_label_idx" ON "app"."classes" USING btree ("branch_id","classday_label");--> statement-breakpoint
CREATE UNIQUE INDEX "enrollments_student_class_open_idx" ON "app"."enrollments" USING btree ("student_id","class_id") WHERE "app"."enrollments"."end_date" is null;--> statement-breakpoint
CREATE INDEX "students_branch_name_idx" ON "app"."students" USING btree ("branch_id","name");