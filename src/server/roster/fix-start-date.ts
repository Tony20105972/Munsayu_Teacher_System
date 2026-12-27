// scope-exempt: 운영자가 터미널에서 한 번 돌리는 정리 도구. 앱 화면이나 요청에서 부르지 않는다
// 한 번 쓰는 정리: 직접 넣기가 수강 시작일을 '넣은 날'로 저장하던 때의 행을
// 지금 규칙(반 요일의 가장 최근 날짜)으로 바로잡는다.
import { and, eq, isNull } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { defaultEnrollmentStartDate, toDateOnly } from "@/lib/date";
import { audit } from "@/server/audit";
import { auditLogs, classes, enrollments } from "@/server/db/schema";

type Db = PgDatabase<PgQueryResultHKT>;

export type StartDateFix = {
  enrollmentId: string;
  studentId: string;
  branchId: string;
  from: string;
  to: string;
};

function seoulDate(at: Date): Date {
  return new Date(at.toLocaleString("en-US", { timeZone: "Asia/Seoul" }));
}

// 대상: 직접 넣은(student.create 기록) 학생 중 수강이 하나뿐이고,
// 시작일이 넣은 날 그대로이며, 그 주 수업일이 넣은 날보다 앞선 경우
export async function findStartDateFixes(db: Db): Promise<StartDateFix[]> {
  const rows = await db
    .select({
      enrollmentId: enrollments.id,
      studentId: enrollments.studentId,
      startDate: enrollments.startDate,
      weekday: classes.weekday,
      branchId: classes.branchId,
      createdAt: auditLogs.createdAt,
    })
    .from(auditLogs)
    .innerJoin(
      enrollments,
      and(
        eq(enrollments.studentId, auditLogs.targetId),
        isNull(enrollments.endDate),
      ),
    )
    .innerJoin(classes, eq(classes.id, enrollments.classId))
    .where(eq(auditLogs.action, "student.create"));

  const all = await db
    .select({ studentId: enrollments.studentId })
    .from(enrollments);
  const count = new Map<string, number>();
  for (const e of all) {
    count.set(e.studentId, (count.get(e.studentId) ?? 0) + 1);
  }

  return rows.flatMap((row) => {
    const created = seoulDate(row.createdAt);
    const to = defaultEnrollmentStartDate(row.weekday, created);
    const untouched = row.startDate === toDateOnly(created);
    if (count.get(row.studentId) !== 1 || !untouched || to >= row.startDate) {
      return [];
    }
    return [
      {
        enrollmentId: row.enrollmentId,
        studentId: row.studentId,
        branchId: row.branchId,
        from: row.startDate,
        to,
      },
    ];
  });
}

export async function applyStartDateFixes(
  db: Db,
  fixes: StartDateFix[],
): Promise<void> {
  await db.transaction(async (tx) => {
    for (const fix of fixes) {
      await tx
        .update(enrollments)
        .set({ startDate: fix.to })
        .where(eq(enrollments.id, fix.enrollmentId));
      await audit(tx, {
        actorStaffId: null,
        action: "student.update",
        targetType: "student",
        targetId: fix.studentId,
        branchId: fix.branchId,
        summary: { startDateFrom: fix.from, startDateTo: fix.to },
      });
    }
  });
}
