import {
  check,
  integer,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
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

// 강사가 본사나 지점장에게 넘긴 주간 엑셀. 파일은 저장하지 않고 받은 사람이 내려받을 때 만든다 (ADR 0018)
export const exportHandoffs = app.table(
  "export_handoffs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    classWeekId: uuid("class_week_id")
      .notNull()
      .references(() => classWeeks.id, { onDelete: "cascade" }),
    recipientStaffId: uuid("recipient_staff_id")
      .notNull()
      .references(() => staff.id, { onDelete: "cascade" }),
    senderStaffId: uuid("sender_staff_id").references(() => staff.id, {
      onDelete: "set null",
    }),
    sentAt: timestamp("sent_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    unique("export_handoffs_week_recipient_unique").on(
      t.classWeekId,
      t.recipientStaffId,
    ),
  ],
);
