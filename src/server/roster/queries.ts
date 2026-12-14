import { and, eq, inArray, isNull } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { maskPhone } from "@/lib/phone";
import { classCondition, studentCondition } from "@/server/auth/scope";
import type { Scope } from "@/server/auth/types";
import { db as defaultDb } from "@/server/db/client";
import { classes, enrollments, guardians, students } from "@/server/db/schema";

type Db = PgDatabase<PgQueryResultHKT>;

export async function listClasses(scope: Scope, db: Db = defaultDb) {
  return db.select().from(classes).where(classCondition(scope, classes.id));
}

export async function listStudents(
  scope: Scope,
  filter: { classId?: string; status?: string } = {},
  db: Db = defaultDb,
) {
  const conditions = [studentCondition(scope, students.id)];
  if (filter.status) {
    conditions.push(eq(students.status, filter.status));
  }
  if (filter.classId) {
    conditions.push(
      inArray(
        students.id,
        db
          .select({ studentId: enrollments.studentId })
          .from(enrollments)
          .where(
            and(
              eq(enrollments.classId, filter.classId),
              isNull(enrollments.endDate),
            ),
          ),
      ),
    );
  }

  const rows = await db
    .select({
      id: students.id,
      name: students.name,
      givenName: students.givenName,
      grade: students.grade,
      school: students.school,
      status: students.status,
      guardianPhone: guardians.phone,
    })
    .from(students)
    .leftJoin(
      guardians,
      and(eq(guardians.studentId, students.id), eq(guardians.isPrimary, true)),
    )
    .where(and(...conditions));

  return rows.map((row) => ({
    ...row,
    guardianPhone: row.guardianPhone ? maskPhone(row.guardianPhone) : null,
  }));
}

export async function getStudent(scope: Scope, id: string, db: Db = defaultDb) {
  const [row] = await db
    .select()
    .from(students)
    .where(and(eq(students.id, id), studentCondition(scope, students.id)))
    .limit(1);
  return row ?? null;
}
