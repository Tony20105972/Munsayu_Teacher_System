import {
  check,
  jsonb,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { app } from "./schema";
import { staff } from "./org";
import { lessonRecords } from "./lessons";

// final_*: 강사가 쓴 문장, 학부모에게 나감. 로그 금지
export const feedbackDrafts = app.table(
  "feedback_drafts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    lessonRecordId: uuid("lesson_record_id")
      .notNull()
      .references(() => lessonRecords.id, { onDelete: "cascade" }),
    status: text("status").notNull().default("draft"),
    finalStrength: text("final_strength").notNull().default(""),
    finalImprove: text("final_improve").notNull().default(""),
    finalComment: text("final_comment").notNull().default(""),
    issues: jsonb("issues").notNull().default([]),
    writtenBy: uuid("written_by").references(() => staff.id, {
      onDelete: "set null",
    }),
    approvedBy: uuid("approved_by").references(() => staff.id, {
      onDelete: "set null",
    }),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("feedback_drafts_lesson_record_idx").on(t.lessonRecordId),
    check(
      "feedback_drafts_status_valid",
      sql`${t.status} in ('draft', 'needs_fix', 'approved')`,
    ),
  ],
);
