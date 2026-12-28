import { and, eq, inArray, isNotNull, isNull, or } from "drizzle-orm";
import { notFound } from "next/navigation";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { maskPhone } from "@/lib/phone";
import {
  assertBranch,
  classCondition,
  studentCondition,
} from "@/server/auth/scope";
import type { Scope } from "@/server/auth/types";
import { db as defaultDb } from "@/server/db/client";
import {
  classes,
  enrollments,
  guardians,
  staff,
  staffClassAssignments,
  students,
} from "@/server/db/schema";

type Db = PgDatabase<PgQueryResultHKT>;

export async function listClasses(scope: Scope, db: Db = defaultDb) {
  return db.select().from(classes).where(classCondition(scope, classes.id));
}

export async function getClass(scope: Scope, id: string, db: Db = defaultDb) {
  const [row] = await db
    .select()
    .from(classes)
    .where(and(eq(classes.id, id), classCondition(scope, classes.id)))
    .limit(1);
  if (!row) {
    notFound();
  }
  return row;
}

export async function listClassTeacherIds(
  scope: Scope,
  classId: string,
  db: Db = defaultDb,
): Promise<string[]> {
  await getClass(scope, classId, db);
  const rows = await db
    .select({ staffId: staffClassAssignments.staffId })
    .from(staffClassAssignments)
    .where(eq(staffClassAssignments.classId, classId));
  return rows.map((row) => row.staffId);
}

// listBranchTeachers: assignTeachers 체크박스용. scope 밖 지점이면 404.
// classId를 주면 다른 지점 소속이어도 이미 그 반 담당인 강사를 함께 보여 준다 (ADR 0017)
export async function listBranchTeachers(
  scope: Scope,
  branchId: string,
  db: Db = defaultDb,
  classId?: string,
) {
  assertBranch(scope, branchId);
  const assigned = classId ? await listClassTeacherIds(scope, classId, db) : [];
  return db
    .select({ id: staff.id, name: staff.name })
    .from(staff)
    .where(
      and(
        eq(staff.role, "teacher"),
        or(eq(staff.branchId, branchId), inArray(staff.id, assigned)),
      ),
    );
}

export async function listStudents(
  scope: Scope,
  filter: { classId?: string; status?: string; hidden?: boolean } = {},
  db: Db = defaultDb,
) {
  // 숨긴 학생(archived_at)은 기본 목록에서 빼고, hidden이면 숨긴 학생만
  const conditions = [
    studentCondition(scope, students.id),
    filter.hidden
      ? isNotNull(students.archivedAt)
      : isNull(students.archivedAt),
  ];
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

// getGuardians: 학생 수정 화면용. scope 밖 학생이면 404
export async function getGuardians(
  scope: Scope,
  studentId: string,
  db: Db = defaultDb,
) {
  const student = await getStudent(scope, studentId, db);
  if (!student) {
    notFound();
  }
  return db.select().from(guardians).where(eq(guardians.studentId, studentId));
}

// getStudentEnrollment: 현재 수강 중인 반 id. 없으면 null
export async function getStudentEnrollment(
  scope: Scope,
  studentId: string,
  db: Db = defaultDb,
) {
  const student = await getStudent(scope, studentId, db);
  if (!student) {
    notFound();
  }
  const [row] = await db
    .select({ classId: enrollments.classId })
    .from(enrollments)
    .where(
      and(eq(enrollments.studentId, studentId), isNull(enrollments.endDate)),
    )
    .limit(1);
  return row?.classId ?? null;
}
