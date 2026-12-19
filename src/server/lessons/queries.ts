import { and, eq, gte, inArray, isNull, lte, or } from "drizzle-orm";
import { notFound } from "next/navigation";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { classDatesAround, toDateOnly, weekLabel } from "@/lib/date";
import {
  assertCanWriteClass,
  assertClass,
  assertEnrolledInClass,
} from "@/server/auth/scope";
import type { Scope } from "@/server/auth/types";
import { db as defaultDb } from "@/server/db/client";
import { time } from "@/server/perf/timing";
import {
  assessmentResults,
  assessments,
  assignments,
  assignmentStatus,
  classes,
  classWeeks,
  enrollments,
  lessonRecords,
  students,
} from "@/server/db/schema";

type Db = PgDatabase<PgQueryResultHKT>;

const DEFAULT_VOCAB_MAX_SCORE = 20;

function parseDateOnly(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year!, month! - 1, day!);
}

export async function getWeek(scope: Scope, weekId: string, db: Db) {
  const [week] = await db
    .select()
    .from(classWeeks)
    .where(eq(classWeeks.id, weekId))
    .limit(1);
  if (!week) {
    notFound();
  }
  await assertClass(scope, week.classId, db);
  return week;
}

export async function listWeeks(
  scope: Scope,
  classId: string,
  db: Db = defaultDb,
): Promise<{ date: string; label: string; weekId?: string }[]> {
  await assertClass(scope, classId, db);
  const [cls] = await db
    .select({ weekday: classes.weekday })
    .from(classes)
    .where(eq(classes.id, classId))
    .limit(1);
  if (!cls) {
    notFound();
  }

  const existingWeeks = await db
    .select({ id: classWeeks.id, date: classWeeks.date })
    .from(classWeeks)
    .where(eq(classWeeks.classId, classId));
  const weekIdByDate = new Map(existingWeeks.map((w) => [w.date, w.id]));

  const dates = new Set(
    classDatesAround(cls.weekday, new Date()).map(toDateOnly),
  );
  for (const week of existingWeeks) {
    dates.add(week.date);
  }

  return [...dates].sort().map((date) => ({
    date,
    label: weekLabel(parseDateOnly(date)),
    weekId: weekIdByDate.get(date),
  }));
}

export async function ensureWeek(
  scope: Scope,
  classId: string,
  date: string,
  db: Db = defaultDb,
): Promise<string> {
  await assertClass(scope, classId, db);
  await assertCanWriteClass(scope, classId, db);
  const [cls] = await db
    .select({ weekday: classes.weekday })
    .from(classes)
    .where(eq(classes.id, classId))
    .limit(1);
  if (!cls) {
    notFound();
  }
  if (parseDateOnly(date).getDay() !== cls.weekday) {
    throw new Error("날짜 요일이 반 요일과 다릅니다");
  }

  const [existing] = await db
    .select({ id: classWeeks.id })
    .from(classWeeks)
    .where(and(eq(classWeeks.classId, classId), eq(classWeeks.date, date)))
    .limit(1);
  if (existing) {
    return existing.id;
  }

  const [created] = await db
    .insert(classWeeks)
    .values({ classId, date })
    .returning({ id: classWeeks.id });
  return created!.id;
}

export async function updateWeekInfo(
  scope: Scope,
  weekId: string,
  input: { topic?: string; topicNote?: string; homeQuestion?: string },
  db: Db = defaultDb,
): Promise<void> {
  const week = await getWeek(scope, weekId, db);
  await assertCanWriteClass(scope, week.classId, db);
  await db
    .update(classWeeks)
    .set({ ...input, updatedAt: new Date() })
    .where(eq(classWeeks.id, weekId));
}

export async function getWeekBoard(
  scope: Scope,
  weekId: string,
  db: Db = defaultDb,
) {
  const week = await time("db:getWeek", () => getWeek(scope, weekId, db));

  // 서로 의존하지 않는 세 조회(수강생, 평가, 과제)를 동시에 보낸다
  const [enrolledStudents, assessmentRowsInitial, dueAssignments] =
    await Promise.all([
      time("db:enrolledStudents", () =>
        db
          .select({
            id: students.id,
            name: students.name,
            givenName: students.givenName,
          })
          .from(students)
          .innerJoin(enrollments, eq(enrollments.studentId, students.id))
          .where(
            and(
              eq(enrollments.classId, week.classId),
              lte(enrollments.startDate, week.date),
              or(
                isNull(enrollments.endDate),
                gte(enrollments.endDate, week.date),
              ),
              isNull(students.archivedAt),
            ),
          ),
      ),
      time("db:assessments", () =>
        db
          .select()
          .from(assessments)
          .where(eq(assessments.classWeekId, weekId)),
      ),
      time("db:dueAssignments", () =>
        db
          .select()
          .from(assignments)
          .where(
            and(
              eq(assignments.classId, week.classId),
              eq(assignments.dueDate, week.date),
              isNull(assignments.archivedAt),
            ),
          ),
      ),
    ]);
  const studentIds = enrolledStudents.map((s) => s.id);
  const assignmentIds = dueAssignments.map((a) => a.id);

  // 수강생 기록, 평가 결과(필요하면 어휘 평가를 먼저 만든 뒤), 과제 상태도 서로 의존하지 않는다
  const [records, { assessmentRows, results }, statuses] = await Promise.all([
    studentIds.length
      ? time("db:lessonRecords", () =>
          db
            .select()
            .from(lessonRecords)
            .where(
              and(
                eq(lessonRecords.classWeekId, weekId),
                inArray(lessonRecords.studentId, studentIds),
              ),
            ),
        )
      : Promise.resolve([]),
    (async () => {
      let assessmentRows = assessmentRowsInitial;
      if (!assessmentRows.some((a) => a.kind === "vocab")) {
        await time("db:ensureVocabAssessment", () =>
          db
            .insert(assessments)
            .values({
              classWeekId: weekId,
              kind: "vocab",
              maxScore: String(DEFAULT_VOCAB_MAX_SCORE),
            })
            .onConflictDoNothing(),
        );
        assessmentRows = await time("db:assessmentsRefetch", () =>
          db
            .select()
            .from(assessments)
            .where(eq(assessments.classWeekId, weekId)),
        );
      }
      const assessmentIds = assessmentRows.map((a) => a.id);
      const results = assessmentIds.length
        ? await time("db:assessmentResults", () =>
            db
              .select()
              .from(assessmentResults)
              .where(inArray(assessmentResults.assessmentId, assessmentIds)),
          )
        : [];
      return { assessmentRows, results };
    })(),
    assignmentIds.length
      ? time("db:assignmentStatuses", () =>
          db
            .select()
            .from(assignmentStatus)
            .where(inArray(assignmentStatus.assignmentId, assignmentIds)),
        )
      : Promise.resolve([]),
  ]);

  const studentBoards = enrolledStudents.map((student) => {
    const record = records.find((r) => r.studentId === student.id) ?? null;
    const scores = Object.fromEntries(
      results
        .filter((r) => r.studentId === student.id)
        .map((r) => [r.assessmentId, Number(r.score)]),
    );
    const due = dueAssignments.filter(
      (a) => a.studentId === null || a.studentId === student.id,
    );

    return {
      id: student.id,
      name: student.name,
      givenName: student.givenName,
      attendance: record?.attendance ?? null,
      memo: record?.memo ?? "",
      scores,
      dueAssignments: due.map((a) => ({
        id: a.id,
        title: a.title,
        kind: a.kind,
        done: statuses.some(
          (s) =>
            s.assignmentId === a.id && s.studentId === student.id && s.done,
        ),
      })),
    };
  });

  return {
    week: {
      id: week.id,
      classId: week.classId,
      date: week.date,
      topic: week.topic,
      topicNote: week.topicNote,
      homeQuestion: week.homeQuestion,
    },
    students: studentBoards,
    assessments: assessmentRows.map((a) => ({
      id: a.id,
      kind: a.kind as "vocab" | "reading" | "writing",
      title: a.title,
      maxScore: Number(a.maxScore),
    })),
  };
}

export async function saveRecord(
  scope: Scope,
  weekId: string,
  studentId: string,
  input: { attendance?: "present" | "late" | "absent"; memo?: string },
  db: Db = defaultDb,
): Promise<string> {
  const week = await getWeek(scope, weekId, db);
  await assertCanWriteClass(scope, week.classId, db);
  await assertEnrolledInClass(studentId, week.classId, db);

  const [existing] = await db
    .select()
    .from(lessonRecords)
    .where(
      and(
        eq(lessonRecords.classWeekId, weekId),
        eq(lessonRecords.studentId, studentId),
      ),
    )
    .limit(1);

  if (existing) {
    const memoChanged =
      input.memo !== undefined && input.memo !== existing.memo;
    await db
      .update(lessonRecords)
      .set({
        ...(input.attendance !== undefined
          ? { attendance: input.attendance }
          : {}),
        ...(input.memo !== undefined ? { memo: input.memo } : {}),
        ...(memoChanged ? { memoUpdatedAt: new Date() } : {}),
        updatedBy: scope.staffId,
        updatedAt: new Date(),
      })
      .where(eq(lessonRecords.id, existing.id));
    return existing.id;
  }

  const [created] = await db
    .insert(lessonRecords)
    .values({
      classWeekId: weekId,
      studentId,
      attendance: input.attendance ?? "present",
      memo: input.memo ?? "",
      memoUpdatedAt: input.memo ? new Date() : null,
      updatedBy: scope.staffId,
    })
    .returning({ id: lessonRecords.id });
  return created!.id;
}
