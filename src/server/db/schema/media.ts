import {
  check,
  index,
  integer,
  jsonb,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { app } from "./schema";
import { branches, staff } from "./org";
import { classes, students } from "./roster";
import { assignments, classWeeks } from "./lessons";

// key_original/key_display/key_thumb: 저장 경로, 이름 없음. correction_notes: 첨삭 원문
export const mediaAssets = app.table(
  "media_assets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    branchId: uuid("branch_id")
      .notNull()
      .references(() => branches.id),
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
    classWeekId: uuid("class_week_id")
      .notNull()
      .references(() => classWeeks.id, { onDelete: "cascade" }),
    studentId: uuid("student_id").references(() => students.id, {
      onDelete: "cascade",
    }),
    kind: text("kind").notNull(),
    stage: text("stage"),
    assignmentId: uuid("assignment_id").references(() => assignments.id, {
      onDelete: "set null",
    }),
    keyOriginal: text("key_original").notNull(),
    keyDisplay: text("key_display").notNull(),
    keyThumb: text("key_thumb").notNull(),
    width: integer("width").notNull(),
    height: integer("height").notNull(),
    bytes: integer("bytes").notNull(),
    correctionNotes: jsonb("correction_notes").notNull().default([]),
    caption: text("caption"),
    uploadedBy: uuid("uploaded_by").references(() => staff.id, {
      onDelete: "set null",
    }),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("media_assets_week_student_idx").on(t.classWeekId, t.studentId),
    check(
      "media_assets_kind_valid",
      sql`${t.kind} in ('correction', 'worksheet', 'board', 'other')`,
    ),
    check(
      "media_assets_stage_valid",
      sql`${t.stage} is null or ${t.stage} in ('draft', 'marked', 'final')`,
    ),
    check(
      "media_assets_correction_stage_required",
      sql`${t.kind} <> 'correction' or ${t.stage} is not null`,
    ),
  ],
);
