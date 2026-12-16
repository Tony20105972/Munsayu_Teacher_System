ALTER TABLE "app"."staff" DROP CONSTRAINT "staff_branch_required";
ALTER TABLE "app"."staff" ADD CONSTRAINT "staff_branch_required" CHECK ("app"."staff"."role" = 'hq_admin' or "app"."staff"."branch_id" is not null);
