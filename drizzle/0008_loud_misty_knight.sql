CREATE TABLE "app"."export_handoffs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"class_week_id" uuid NOT NULL,
	"recipient_staff_id" uuid NOT NULL,
	"sender_staff_id" uuid,
	"sent_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "export_handoffs_week_recipient_unique" UNIQUE("class_week_id","recipient_staff_id")
);
--> statement-breakpoint
ALTER TABLE "app"."export_handoffs" ADD CONSTRAINT "export_handoffs_class_week_id_class_weeks_id_fk" FOREIGN KEY ("class_week_id") REFERENCES "app"."class_weeks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."export_handoffs" ADD CONSTRAINT "export_handoffs_recipient_staff_id_staff_id_fk" FOREIGN KEY ("recipient_staff_id") REFERENCES "app"."staff"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."export_handoffs" ADD CONSTRAINT "export_handoffs_sender_staff_id_staff_id_fk" FOREIGN KEY ("sender_staff_id") REFERENCES "app"."staff"("id") ON DELETE set null ON UPDATE no action;