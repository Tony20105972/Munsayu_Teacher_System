export type AuditAction =
  | "staff.invite"
  | "staff.role_change"
  | "staff.deactivate"
  | "staff.reactivate"
  | "branch.create"
  | "branch.update"
  | "class.create"
  | "class.update"
  | "class.assign"
  | "student.update"
  | "guardian.upsert"
  | "enrollment.move"
  | "roster.import_apply";
