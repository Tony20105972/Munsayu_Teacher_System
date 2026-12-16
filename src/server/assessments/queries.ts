import { and, desc, eq, inArray, lte } from "drizzle-orm";
import { notFound } from "next/navigation";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { vocabPercent } from "@/server/analytics/weekly";
import {
  assertCanWriteClass,
  assertEnrolledInClass,
  assertStudent,
} from "@/server/auth/scope";
import type { Scope } from "@/server/auth/types";
import { db as defaultDb } from "@/server/db/client";
import {
  assessmentResults,
  assessments,
  classWeeks,
  lessonRecords,
} from "@/server/db/schema";
import { getWeek } from "@/server/lessons/queries";

type Db = PgDatabase<PgQueryResultHKT>;
type AssessmentKind = "vocab" | "reading" | "writing";

export async function ensureAssessment(
  scope: Scope,
  weekId: string,
  kind: AssessmentKind,
  maxScore: number,
  title?: string,
  db: Db = defaultDb,
): Promise<string> {
  const week = await getWeek(scope, weekId, db);
  await assertCanWriteClass(scope, week.classId, db);

  if (kind === "vocab") {
    const [existing] = await db
      .select({ id: assessments.id })
      .from(assessments)
      .where(
        and(eq(assessments.classWeekId, weekId), eq(assessments.kind, "vocab")),
      )
      .limit(1);
    if (existing) {
      return existing.id;
    }
  }

  const [created] = await db
    .insert(assessments)
    .values({
      classWeekId: weekId,
      kind,
      title: title ?? null,
      maxScore: String(maxScore),
    })
    .returning({ id: assessments.id });
  return created!.id;
}

export async function setScore(
  scope: Scope,
  assessmentId: string,
  studentId: string,
  score: number | null,
  db: Db = defaultDb,
): Promise<void> {
  const [assessment] = await db
    .select()
    .from(assessments)
    .where(eq(assessments.id, assessmentId))
    .limit(1);
  if (!assessment) {
    notFound();
  }
  const week = await getWeek(scope, assessment.classWeekId, db);
  await assertCanWriteClass(scope, week.classId, db);
  await assertEnrolledInClass(studentId, week.classId, db);

  if (score === null) {
    await db
      .delete(assessmentResults)
      .where(
        and(
          eq(assessmentResults.assessmentId, assessmentId),
          eq(assessmentResults.studentId, studentId),
        ),
      );
    return;
  }

  if (score > Number(assessment.maxScore)) {
    throw new Error("점수가 만점을 넘었습니다");
  }

  const [existing] = await db
    .select({ id: assessmentResults.id })
    .from(assessmentResults)
    .where(
      and(
        eq(assessmentResults.assessmentId, assessmentId),
        eq(assessmentResults.studentId, studentId),
      ),
    )
    .limit(1);

  if (existing) {
    await db
      .update(assessmentResults)
      .set({
        score: String(score),
        updatedBy: scope.staffId,
        updatedAt: new Date(),
      })
      .where(eq(assessmentResults.id, existing.id));
    return;
  }

  await db.insert(assessmentResults).values({
    assessmentId,
    studentId,
    score: String(score),
    updatedBy: scope.staffId,
  });
}

export async function vocabHistory(
  scope: Scope,
  studentId: string,
  upToDate: string,
  weeks = 4,
  db: Db = defaultDb,
): Promise<{ date: string; percent: number | null }[]> {
  await assertStudent(scope, studentId, db);

  const weekRows = await db
    .select({ weekId: classWeeks.id, date: classWeeks.date })
    .from(lessonRecords)
    .innerJoin(classWeeks, eq(classWeeks.id, lessonRecords.classWeekId))
    .where(
      and(
        eq(lessonRecords.studentId, studentId),
        lte(classWeeks.date, upToDate),
      ),
    )
    .orderBy(desc(classWeeks.date))
    .limit(weeks);

  const weekIds = weekRows.map((w) => w.weekId);
  const scoreRows = weekIds.length
    ? await db
        .select({
          classWeekId: assessments.classWeekId,
          score: assessmentResults.score,
          maxScore: assessments.maxScore,
        })
        .from(assessments)
        .innerJoin(
          assessmentResults,
          and(
            eq(assessmentResults.assessmentId, assessments.id),
            eq(assessmentResults.studentId, studentId),
          ),
        )
        .where(
          and(
            eq(assessments.kind, "vocab"),
            inArray(assessments.classWeekId, weekIds),
          ),
        )
    : [];

  return weekRows
    .map((w) => {
      const row = scoreRows.find((s) => s.classWeekId === w.weekId);
      return {
        date: w.date,
        percent: row
          ? vocabPercent(Number(row.score), Number(row.maxScore))
          : null,
      };
    })
    .sort((a, b) => a.date.localeCompare(b.date));
}
