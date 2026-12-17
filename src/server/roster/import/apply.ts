import { and, eq, isNull } from "drizzle-orm";
import { notFound } from "next/navigation";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { defaultEnrollmentStartDate, todayInSeoul } from "@/lib/date";
import { splitGivenName } from "@/lib/korean-name";
import { audit } from "@/server/audit";
import { assertCanWriteClass } from "@/server/auth/scope";
import type { Scope } from "@/server/auth/types";
import { db as defaultDb } from "@/server/db/client";
import {
  classes,
  enrollments,
  guardians,
  rosterImports,
  staffClassAssignments,
  students,
} from "@/server/db/schema";
import {
  classifyRows,
  type ExtractedRow,
  type StudentExisting,
} from "./roster";
import type { ClassChoice } from "./preview";

type Db = PgDatabase<PgQueryResultHKT>;

// 새 반 기본값: 기존 관리자 화면(admin/classes/actions.ts)이 입력칸을 안 채웠을 때
// 쓰는 값과 같다. 전부 '반과 학생' 화면에서 나중에 고칠 수 있다.
const NEW_CLASS_DEFAULTS = {
  grade: "",
  weekday: 0,
  track: "독해반" as const,
};

async function loadImport(scope: Scope, importId: string, tx: Db) {
  const [importRow] = await tx
    .select()
    .from(rosterImports)
    .where(eq(rosterImports.id, importId))
    .limit(1);
  if (!importRow) {
    notFound();
  }
  if (scope.kind !== "all" && importRow!.branchId !== scope.branchId) {
    notFound();
  }
  // 강사는 자신이 올린 가져오기만 반영할 수 있다
  if (scope.kind === "teacher" && importRow!.createdBy !== scope.staffId) {
    notFound();
  }
  if (importRow!.status !== "preview") {
    throw new Error("이미 반영되었거나 취소된 가져오기입니다.");
  }
  return importRow!;
}

// resolveClassId: "existing"이면 그대로, "new"면 지금 만들고 올린 사람을 담당으로
// 지정한다. 실제 쓰기 권한(assertCanWriteClass)은 호출하는 쪽에서 확인한다.
async function resolveClassId(
  scope: Scope,
  branchId: string,
  choice: ClassChoice,
  tx: Db,
): Promise<string> {
  if (choice.kind === "existing") {
    return choice.classId;
  }
  const [created] = await tx
    .insert(classes)
    .values({
      branchId,
      name: choice.name.trim(),
      grade: NEW_CLASS_DEFAULTS.grade,
      weekday: NEW_CLASS_DEFAULTS.weekday,
      track: NEW_CLASS_DEFAULTS.track,
    })
    .returning({ id: classes.id });
  const classId = created!.id;
  await tx
    .insert(staffClassAssignments)
    .values({ staffId: scope.staffId, classId })
    .onConflictDoNothing();
  return classId;
}

async function loadExistingStudents(
  branchId: string,
  tx: Db,
): Promise<StudentExisting[]> {
  return tx
    .select({
      id: students.id,
      name: students.name,
      guardianPhone: guardians.phone,
      classId: enrollments.classId,
    })
    .from(students)
    .leftJoin(
      guardians,
      and(eq(guardians.studentId, students.id), eq(guardians.isPrimary, true)),
    )
    .leftJoin(
      enrollments,
      and(eq(enrollments.studentId, students.id), isNull(enrollments.endDate)),
    )
    .where(eq(students.branchId, branchId));
}

// applyRoster: 지점+이름+보호자 전화로 같은 학생을 찾아 추가하거나 고른 반에
// 수강만 새로 만든다. 전화가 없거나 형식이 틀린 행은 이름만으로 새 학생을 만든다.
// 파일에 없는 기존 학생, 다른 반 수강은 건드리지 않는다. 끝나면 rows를 null로 지운다.
export async function applyRoster(
  scope: Scope,
  importId: string,
  db: Db = defaultDb,
  startDates: Record<number, string> = {},
) {
  return db.transaction(async (tx) => {
    const importRow = await loadImport(scope, importId, tx);
    const choice = importRow.courseSlot as ClassChoice | null;
    if (!choice) {
      throw new Error("반을 먼저 고르세요.");
    }
    const rows = (importRow.rows ?? []) as ExtractedRow[];

    const classId = await resolveClassId(scope, importRow.branchId, choice, tx);
    if (scope.kind === "teacher") {
      await assertCanWriteClass(scope, classId, tx);
    }
    const [classRow] = await tx
      .select({ grade: classes.grade, weekday: classes.weekday })
      .from(classes)
      .where(eq(classes.id, classId))
      .limit(1);
    const classGrade = classRow?.grade ?? "";
    // 새로 만드는 반의 요일은 아직 의미가 없는 기본값이라 '요일 모름'으로 다룬다
    const weekdayForDefault =
      choice.kind === "new" ? null : (classRow?.weekday ?? null);
    const defaultStartDate = defaultEnrollmentStartDate(
      weekdayForDefault,
      todayInSeoul(),
    );

    const existing = await loadExistingStudents(importRow.branchId, tx);
    const classification = classifyRows(existing, rows, classId, scope);

    let added = 0;
    let same = 0;
    for (const [index, entry] of classification.entries()) {
      if (entry.kind === "same") {
        same++;
        continue;
      }
      // blocked: 담당이 아닌 다른 반 소속 학생과 매칭됨 — 반영하지 않고 건너뛴다
      if (entry.kind === "blocked") {
        continue;
      }

      let studentId: string;
      if (entry.kind === "add" && entry.existingStudentId) {
        studentId = entry.existingStudentId;
      } else {
        const [student] = await tx
          .insert(students)
          .values({
            branchId: importRow.branchId,
            name: entry.row.name,
            givenName: splitGivenName(entry.row.name),
            grade: classGrade,
            status: "enrolled",
          })
          .returning({ id: students.id });
        studentId = student!.id;
        if (entry.row.guardianPhone) {
          await tx.insert(guardians).values({
            studentId,
            name: null,
            relation: null,
            phone: entry.row.guardianPhone,
            isPrimary: true,
          });
        }
      }

      await tx.insert(enrollments).values({
        studentId,
        classId,
        startDate: startDates[index]?.trim() || defaultStartDate,
      });
      added++;
    }

    const summary = { added, same };
    await tx
      .update(rosterImports)
      .set({ rows: null, status: "applied", appliedAt: new Date(), summary })
      .where(eq(rosterImports.id, importId));

    await audit(tx, {
      actorStaffId: scope.staffId,
      action: "roster.import_apply",
      targetType: "roster_import",
      targetId: importId,
      branchId: importRow.branchId,
      summary: { kind: "roster", ...summary },
    });

    return summary;
  });
}
