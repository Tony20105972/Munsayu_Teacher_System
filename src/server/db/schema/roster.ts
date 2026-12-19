import {
  boolean,
  check,
  date,
  index,
  jsonb,
  primaryKey,
  smallint,
  text,
  time,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { app } from "./schema";
import { branches, staff } from "./org";

export const classes = app.table(
  "classes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    branchId: uuid("branch_id")
      .notNull()
      .references(() => branches.id),
    name: text("name").notNull(),
    grade: text("grade").notNull(),
    weekday: smallint("weekday").notNull(),
    startTime: time("start_time"),
    endTime: time("end_time"),
    track: text("track").notNull(),
    classdayLabel: text("classday_label"),
    active: boolean("active").notNull().default(true),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("classes_branch_classday_label_idx").on(
      t.branchId,
      t.classdayLabel,
    ),
    check("classes_weekday_range", sql`${t.weekday} between 0 and 6`),
    check("classes_track_valid", sql`${t.track} in ('독해반', '논리반')`),
  ],
);

export const staffClassAssignments = app.table(
  "staff_class_assignments",
  {
    staffId: uuid("staff_id")
      .notNull()
      .references(() => staff.id, { onDelete: "cascade" }),
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.staffId, t.classId] })],
);

// students.name, given_name, school: PII
export const students = app.table(
  "students",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    branchId: uuid("branch_id")
      .notNull()
      .references(() => branches.id),
    name: text("name").notNull(),
    givenName: text("given_name").notNull(),
    grade: text("grade").notNull(),
    school: text("school"),
    status: text("status").notNull().default("enrolled"),
    spectrumStudentId: text("spectrum_student_id"),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("students_branch_name_idx").on(t.branchId, t.name),
    check(
      "students_status_valid",
      sql`${t.status} in ('enrolled', 'paused', 'left')`,
    ),
  ],
);

export const enrollments = app.table(
  "enrollments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
    startDate: date("start_date").notNull(),
    endDate: date("end_date"),
  },
  (t) => [
    uniqueIndex("enrollments_student_class_open_idx")
      .on(t.studentId, t.classId)
      .where(sql`${t.endDate} is null`),
  ],
);

// guardians.name, phone: PII
export const guardians = app.table(
  "guardians",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    name: text("name"),
    relation: text("relation"),
    phone: text("phone").notNull(),
    isPrimary: boolean("is_primary").notNull().default(false),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    check(
      "guardians_relation_valid",
      sql`${t.relation} is null or ${t.relation} in ('모', '부', '기타')`,
    ),
  ],
);

// rows, mapping: PII (반영 후 null로 지움)
export const rosterImports = app.table(
  "roster_imports",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    branchId: uuid("branch_id")
      .notNull()
      .references(() => branches.id),
    kind: text("kind").notNull(),
    createdBy: uuid("created_by").references(() => staff.id, {
      onDelete: "set null",
    }),
    fileName: text("file_name").notNull(),
    courseSlot: jsonb("course_slot"),
    mapping: jsonb("mapping"),
    rows: jsonb("rows"),
    summary: jsonb("summary"),
    status: text("status").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    appliedAt: timestamp("applied_at", { withTimezone: true }),
  },
  (t) => [
    check("roster_imports_kind_valid", sql`${t.kind} in ('courses', 'roster')`),
    check(
      "roster_imports_status_valid",
      sql`${t.status} in ('preview', 'applied', 'cancelled')`,
    ),
  ],
);
