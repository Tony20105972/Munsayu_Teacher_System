import { notFound } from "next/navigation";
import {
  and,
  eq,
  inArray,
  isNull,
  sql,
  type Column,
  type SQL,
} from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { db as defaultDb } from "@/server/db/client";
import {
  classes,
  enrollments,
  staffClassAssignments,
  students,
} from "@/server/db/schema";
import type { Scope, Staff } from "./types";

type Db = PgDatabase<PgQueryResultHKT>;

export async function scopeFor(
  staff: Staff,
  db: Db = defaultDb,
): Promise<Scope> {
  if (staff.role === "hq_admin") {
    return { kind: "all", staffId: staff.id };
  }
  if (staff.role === "branch_manager") {
    if (staff.branchId === null) {
      throw new Error("branch_manager는 branchId가 있어야 한다");
    }
    return { kind: "branch", staffId: staff.id, branchId: staff.branchId };
  }
  const assigned = await db
    .select({ classId: staffClassAssignments.classId })
    .from(staffClassAssignments)
    .innerJoin(classes, eq(classes.id, staffClassAssignments.classId))
    .where(
      and(
        eq(staffClassAssignments.staffId, staff.id),
        eq(classes.active, true),
      ),
    );
  return {
    kind: "teacher",
    staffId: staff.id,
    branchId: staff.branchId,
    classIds: assigned.map((row) => row.classId),
  };
}

// 지점 미배정 teacher(branchId null)는 어떤 branch_id와도 일치하지 않는다.
export function branchCondition(scope: Scope, column: Column): SQL {
  if (scope.kind === "all") {
    return sql`true`;
  }
  if (scope.branchId === null) {
    return sql`false`;
  }
  return eq(column, scope.branchId);
}

export function classCondition(
  scope: Scope,
  column: Column,
  db: Db = defaultDb,
): SQL {
  if (scope.kind === "teacher") {
    if (scope.classIds.length === 0) {
      return sql`false`;
    }
    return inArray(column, scope.classIds);
  }
  if (scope.kind === "branch") {
    return inArray(
      column,
      db
        .select({ id: classes.id })
        .from(classes)
        .where(eq(classes.branchId, scope.branchId)),
    );
  }
  return sql`true`;
}

// studentCondition: teacher는 담당 반에 현재 수강 중인(end_date가 없는) 학생만, branch는 같은 지점 학생.
export function studentCondition(
  scope: Scope,
  column: Column,
  db: Db = defaultDb,
): SQL {
  if (scope.kind === "teacher") {
    if (scope.classIds.length === 0) {
      return sql`false`;
    }
    return inArray(
      column,
      db
        .select({ studentId: enrollments.studentId })
        .from(enrollments)
        .where(
          and(
            inArray(enrollments.classId, scope.classIds),
            isNull(enrollments.endDate),
          ),
        ),
    );
  }
  if (scope.kind === "branch") {
    return inArray(
      column,
      db
        .select({ id: students.id })
        .from(students)
        .where(eq(students.branchId, scope.branchId)),
    );
  }
  return sql`true`;
}

export function assertBranch(scope: Scope, branchId: string): void {
  if (scope.kind === "all") {
    return;
  }
  if (scope.branchId !== branchId) {
    notFound();
  }
}

export async function assertClass(
  scope: Scope,
  classId: string,
  db: Db = defaultDb,
): Promise<void> {
  if (scope.kind === "all") {
    return;
  }
  if (scope.kind === "teacher") {
    if (!scope.classIds.includes(classId)) {
      notFound();
    }
    return;
  }
  const [row] = await db
    .select({ branchId: classes.branchId })
    .from(classes)
    .where(eq(classes.id, classId))
    .limit(1);
  if (!row || row.branchId !== scope.branchId) {
    notFound();
  }
}

export async function assertStudent(
  scope: Scope,
  studentId: string,
  db: Db = defaultDb,
): Promise<void> {
  if (scope.kind === "all") {
    return;
  }
  if (scope.kind === "branch") {
    const [row] = await db
      .select({ branchId: students.branchId })
      .from(students)
      .where(eq(students.id, studentId))
      .limit(1);
    if (!row || row.branchId !== scope.branchId) {
      notFound();
    }
    return;
  }
  if (scope.classIds.length === 0) {
    notFound();
    return;
  }
  const [row] = await db
    .select({ id: enrollments.id })
    .from(enrollments)
    .where(
      and(
        eq(enrollments.studentId, studentId),
        inArray(enrollments.classId, scope.classIds),
        isNull(enrollments.endDate),
      ),
    )
    .limit(1);
  if (!row) {
    notFound();
  }
}

// assertCanWriteClass: 쓰기는 역할과 무관하게 staff_class_assignments에 그 반
// 담당으로 있어야 통과한다. branch_manager, hq_admin도 예외 없음 (ADR 0010).
export async function assertCanWriteClass(
  scope: Scope,
  classId: string,
  db: Db = defaultDb,
): Promise<void> {
  const [row] = await db
    .select({ classId: staffClassAssignments.classId })
    .from(staffClassAssignments)
    .where(
      and(
        eq(staffClassAssignments.staffId, scope.staffId),
        eq(staffClassAssignments.classId, classId),
      ),
    )
    .limit(1);
  if (!row) {
    notFound();
  }
}

// assertEnrolledInClass: studentId가 이 특정 classId에 현재 수강 중인지.
// assertClass(classId)만으로는 studentId가 그 반이 아니어도 통과하므로,
// 수업 기록/점수/과제처럼 두 id를 함께 받는 쓰기 함수는 이것도 같이 불러야 한다.
export async function assertEnrolledInClass(
  studentId: string,
  classId: string,
  db: Db = defaultDb,
): Promise<void> {
  const [row] = await db
    .select({ id: enrollments.id })
    .from(enrollments)
    .where(
      and(
        eq(enrollments.studentId, studentId),
        eq(enrollments.classId, classId),
        isNull(enrollments.endDate),
      ),
    )
    .limit(1);
  if (!row) {
    notFound();
  }
}
