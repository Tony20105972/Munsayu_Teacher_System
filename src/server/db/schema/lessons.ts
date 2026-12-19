import {
  boolean,
  check,
  date,
  index,
  numeric,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { app } from "./schema";
import { staff } from "./org";
import { classes, students } from "./roster";

export const classWeeks = app.table(
  "class_weeks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
    date: date("date").notNull(),
    topic: text("topic"),
    topicNote: text("topic_note"),
    homeQuestion: text("home_question"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [uniqueIndex("class_weeks_class_date_idx").on(t.classId, t.date)],
);

// memo: 학생 관찰, AI 재료. 로그 금지
export const lessonRecords = app.table(
  "lesson_records",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    classWeekId: uuid("class_week_id")
      .notNull()
      .references(() => classWeeks.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    attendance: text("attendance").notNull().default("present"),
    memo: text("memo").notNull().default(""),
    memoUpdatedAt: timestamp("memo_updated_at", { withTimezone: true }),
    updatedBy: uuid("updated_by").references(() => staff.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("lesson_records_week_student_idx").on(
      t.classWeekId,
      t.studentId,
    ),
    check(
      "lesson_records_attendance_valid",
      sql`${t.attendance} in ('present', 'late', 'absent')`,
    ),
  ],
);

export const assessments = app.table(
  "assessments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    classWeekId: uuid("class_week_id")
      .notNull()
      .references(() => classWeeks.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    title: text("title"),
    maxScore: numeric("max_score", { precision: 6, scale: 2 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("assessments_week_vocab_idx")
      .on(t.classWeekId, t.kind)
      .where(sql`${t.kind} = 'vocab'`),
    check(
      "assessments_kind_valid",
      sql`${t.kind} in ('vocab', 'reading', 'writing')`,
    ),
    check("assessments_max_score_positive", sql`${t.maxScore} > 0`),
  ],
);

export const assessmentResults = app.table(
  "assessment_results",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    assessmentId: uuid("assessment_id")
      .notNull()
      .references(() => assessments.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    score: numeric("score", { precision: 6, scale: 2 }).notNull(),
    updatedBy: uuid("updated_by").references(() => staff.id, {
      onDelete: "set null",
    }),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("assessment_results_assessment_student_idx").on(
      t.assessmentId,
      t.studentId,
    ),
    check("assessment_results_score_nonnegative", sql`${t.score} >= 0`),
  ],
);

export const assignments = app.table(
  "assignments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
    assignedWeekId: uuid("assigned_week_id")
      .notNull()
      .references(() => classWeeks.id, { onDelete: "cascade" }),
    dueDate: date("due_date").notNull(),
    kind: text("kind").notNull(),
    title: text("title").notNull(),
    studentId: uuid("student_id").references(() => students.id, {
      onDelete: "cascade",
    }),
    createdBy: uuid("created_by").references(() => staff.id, {
      onDelete: "set null",
    }),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("assignments_class_due_idx").on(t.classId, t.dueDate),
    check(
      "assignments_kind_valid",
      sql`${t.kind} in ('reading', 'exercise', 'rewrite', 'other')`,
    ),
  ],
);

export const assignmentStatus = app.table(
  "assignment_status",
  {
    assignmentId: uuid("assignment_id")
      .notNull()
      .references(() => assignments.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    done: boolean("done").notNull(),
    checkedBy: uuid("checked_by").references(() => staff.id, {
      onDelete: "set null",
    }),
    checkedAt: timestamp("checked_at", { withTimezone: true }),
  },
  (t) => [primaryKey({ columns: [t.assignmentId, t.studentId] })],
);
