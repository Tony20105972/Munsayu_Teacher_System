import { check, integer, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { app } from "./schema";
import { branches, staff } from "./org";
import { students, guardians } from "./roster";
import { classWeeks } from "./lessons";
import { shareLinks } from "./report";

export const exportBatches = app.table(
  "export_batches",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    branchId: uuid("branch_id")
      .notNull()
      .references(() => branches.id),
    kind: text("kind").notNull(),
    classWeekId: uuid("class_week_id").references(() => classWeeks.id, {
      onDelete: "cascade",
    }),
    month: text("month"),
    rowCount: integer("row_count").notNull(),
    exportedBy: uuid("exported_by").references(() => staff.id, {
      onDelete: "set null",
    }),
    exportedAt: timestamp("exported_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    sentMarkedBy: uuid("sent_marked_by").references(() => staff.id, {
      onDelete: "set null",
    }),
    sentMarkedAt: timestamp("sent_marked_at", { withTimezone: true }),
  },
  (t) => [
    check("export_batches_kind_valid", sql`${t.kind} in ('weekly', 'monthly')`),
  ],
);

export const exportRows = app.table("export_rows", {
  id: uuid("id").primaryKey().defaultRandom(),
  exportBatchId: uuid("export_batch_id")
    .notNull()
    .references(() => exportBatches.id, { onDelete: "cascade" }),
  studentId: uuid("student_id")
    .notNull()
    .references(() => students.id, { onDelete: "cascade" }),
  guardianId: uuid("guardian_id")
    .notNull()
    .references(() => guardians.id, { onDelete: "cascade" }),
  shareLinkId: uuid("share_link_id")
    .notNull()
    .references(() => shareLinks.id, { onDelete: "cascade" }),
});
