import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import ExcelJS from "exceljs";
import { notFound } from "next/navigation";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { extractMobile, formatPhone } from "@/lib/phone";
import { audit } from "@/server/audit";
import { assertClass, assertStudent } from "@/server/auth/scope";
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
import {
  createClassSchema,
  updateClassSchema,
  updateStudentSchema,
  upsertGuardianSchema,
  type CreateClassInput,
  type UpdateClassInput,
  type UpdateStudentInput,
  type UpsertGuardianInput,
} from "./schemas";

type Db = PgDatabase<PgQueryResultHKT>;

function requireManager(scope: Scope): void {
  if (scope.kind === "teacher") {
    notFound();
  }
}

const STUDENT_STATUS_LABELS: Record<string, string> = {
  enrolled: "재원",
  paused: "휴원",
  left: "퇴원",
};

const ROSTER_EXPORT_HEADERS = [
  "학생명",
  "학년",
  "학교",
  "반",
  "상태",
  "보호자명",
  "관계",
  "휴대폰",
];

export async function createClass(
  scope: Scope,
  input: CreateClassInput,
  db: Db = defaultDb,
) {
  requireManager(scope);
  const data = createClassSchema.parse(input);
  if (scope.kind === "branch" && data.branchId !== scope.branchId) {
    notFound();
  }

  return db.transaction(async (tx) => {
    const [row] = await tx.insert(classes).values(data).returning();
    await audit(tx, {
      actorStaffId: scope.staffId,
      action: "class.create",
      targetType: "class",
      targetId: row!.id,
      branchId: row!.branchId,
    });
    return row!;
  });
}

export async function updateClass(
  scope: Scope,
  id: string,
  input: UpdateClassInput,
  db: Db = defaultDb,
) {
  requireManager(scope);
  await assertClass(scope, id, db);
  const data = updateClassSchema.parse(input);

  return db.transaction(async (tx) => {
    const [row] = await tx
      .update(classes)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(classes.id, id))
      .returning();
    if (!row) {
      notFound();
    }
    await audit(tx, {
      actorStaffId: scope.staffId,
      action: "class.update",
      targetType: "class",
      targetId: id,
      branchId: row!.branchId,
    });
    return row!;
  });
}

export async function archiveClass(
  scope: Scope,
  id: string,
  db: Db = defaultDb,
) {
  requireManager(scope);
  await assertClass(scope, id, db);

  return db.transaction(async (tx) => {
    const [row] = await tx
      .update(classes)
      .set({ active: false, archivedAt: new Date(), updatedAt: new Date() })
      .where(eq(classes.id, id))
      .returning();
    if (!row) {
      notFound();
    }
    await audit(tx, {
      actorStaffId: scope.staffId,
      action: "class.update",
      targetType: "class",
      targetId: id,
      branchId: row!.branchId,
      summary: { archived: true },
    });
    return row!;
  });
}

// assignTeachers: 같은 지점 teacher만 지정 가능 (teacher는 assertClass에서 걸러짐, branch는 아래에서 확인)
export async function assignTeachers(
  scope: Scope,
  classId: string,
  staffIds: string[],
  db: Db = defaultDb,
) {
  requireManager(scope);
  await assertClass(scope, classId, db);

  if (scope.kind === "branch" && staffIds.length > 0) {
    const rows = await db
      .select({ id: staff.id, branchId: staff.branchId, role: staff.role })
      .from(staff)
      .where(inArray(staff.id, staffIds));
    // 다른 지점 강사는 이미 담당인 경우만 그대로 둘 수 있다 (ADR 0017)
    const current = await db
      .select({ staffId: staffClassAssignments.staffId })
      .from(staffClassAssignments)
      .where(eq(staffClassAssignments.classId, classId));
    const assigned = new Set(current.map((row) => row.staffId));
    const valid = rows.every(
      (row) =>
        row.role === "teacher" &&
        (row.branchId === scope.branchId || assigned.has(row.id)),
    );
    if (!valid || rows.length !== staffIds.length) {
      notFound();
    }
  }

  return db.transaction(async (tx) => {
    await tx
      .delete(staffClassAssignments)
      .where(eq(staffClassAssignments.classId, classId));
    if (staffIds.length > 0) {
      await tx
        .insert(staffClassAssignments)
        .values(staffIds.map((staffId) => ({ staffId, classId })));
    }
    await audit(tx, {
      actorStaffId: scope.staffId,
      action: "class.assign",
      targetType: "class",
      targetId: classId,
      summary: { count: staffIds.length },
    });
  });
}

export async function updateStudent(
  scope: Scope,
  id: string,
  input: UpdateStudentInput,
  db: Db = defaultDb,
) {
  requireManager(scope);
  await assertStudent(scope, id, db);
  const data = updateStudentSchema.parse(input);

  return db.transaction(async (tx) => {
    const [row] = await tx
      .update(students)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(students.id, id))
      .returning();
    if (!row) {
      notFound();
    }
    await audit(tx, {
      actorStaffId: scope.staffId,
      action: "student.update",
      targetType: "student",
      targetId: id,
      branchId: row!.branchId,
    });
    return row!;
  });
}

export async function upsertGuardian(
  scope: Scope,
  studentId: string,
  input: UpsertGuardianInput,
  db: Db = defaultDb,
) {
  requireManager(scope);
  await assertStudent(scope, studentId, db);
  const data = upsertGuardianSchema.parse(input);
  const phone = extractMobile(data.phone);
  if (!phone) {
    throw new Error("휴대폰 번호 형식이 올바르지 않습니다.");
  }

  return db.transaction(async (tx) => {
    const values = {
      studentId,
      name: data.name ?? null,
      relation: data.relation ?? null,
      phone,
      isPrimary: data.isPrimary ?? false,
    };
    const [row] = data.id
      ? await tx
          .update(guardians)
          .set({ ...values, updatedAt: new Date() })
          .where(
            and(eq(guardians.id, data.id), eq(guardians.studentId, studentId)),
          )
          .returning()
      : await tx.insert(guardians).values(values).returning();
    if (!row) {
      notFound();
    }
    await audit(tx, {
      actorStaffId: scope.staffId,
      action: "guardian.upsert",
      targetType: "guardian",
      targetId: row!.id,
    });
    return row!;
  });
}

// moveEnrollment: 현재 반 수강을 끝내고(end_date) 새 반 수강을 시작한다
export async function moveEnrollment(
  scope: Scope,
  studentId: string,
  fromClassId: string,
  toClassId: string,
  date: string,
  db: Db = defaultDb,
) {
  requireManager(scope);
  await assertStudent(scope, studentId, db);
  await assertClass(scope, toClassId, db);

  return db.transaction(async (tx) => {
    const [ended] = await tx
      .update(enrollments)
      .set({ endDate: date })
      .where(
        and(
          eq(enrollments.studentId, studentId),
          eq(enrollments.classId, fromClassId),
          isNull(enrollments.endDate),
        ),
      )
      .returning();
    if (!ended) {
      notFound();
    }
    const [created] = await tx
      .insert(enrollments)
      .values({ studentId, classId: toClassId, startDate: date })
      .returning();
    await audit(tx, {
      actorStaffId: scope.staffId,
      action: "enrollment.move",
      targetType: "student",
      targetId: studentId,
      summary: { fromClassId, toClassId },
    });
    return created!;
  });
}

// exportRoster: hq, branch_manager만. 한 줄 = 한 학생의 현재 수강(복수 반이면 반마다 한 줄)
export async function exportRoster(
  scope: Scope,
  classId?: string,
  db: Db = defaultDb,
): Promise<Buffer> {
  requireManager(scope);
  if (classId) {
    await assertClass(scope, classId, db);
  }

  const conditions = [isNull(enrollments.endDate)];
  if (scope.kind === "branch") {
    conditions.push(eq(classes.branchId, scope.branchId));
  }
  if (classId) {
    conditions.push(eq(enrollments.classId, classId));
  }

  const rows = await db
    .select({
      studentName: students.name,
      grade: students.grade,
      school: students.school,
      className: classes.name,
      status: students.status,
      guardianName: guardians.name,
      guardianRelation: guardians.relation,
      guardianPhone: guardians.phone,
    })
    .from(enrollments)
    .innerJoin(students, eq(enrollments.studentId, students.id))
    .innerJoin(classes, eq(enrollments.classId, classes.id))
    .leftJoin(
      guardians,
      and(eq(guardians.studentId, students.id), eq(guardians.isPrimary, true)),
    )
    .where(and(...conditions))
    .orderBy(asc(classes.name), asc(students.name));

  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("명단");
  sheet.addRow(ROSTER_EXPORT_HEADERS);
  for (const row of rows) {
    sheet.addRow([
      row.studentName,
      row.grade,
      row.school ?? "",
      row.className,
      STUDENT_STATUS_LABELS[row.status] ?? row.status,
      row.guardianName ?? "",
      row.guardianRelation ?? "",
      row.guardianPhone ? formatPhone(row.guardianPhone) : "",
    ]);
  }

  await audit(db, {
    actorStaffId: scope.staffId,
    action: "roster.export",
    targetType: "roster",
    branchId: scope.kind === "branch" ? scope.branchId : undefined,
    summary: classId ? { classId } : {},
  });

  return Buffer.from(await workbook.xlsx.writeBuffer());
}
