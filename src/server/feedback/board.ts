import { and, desc, eq, inArray, lt } from "drizzle-orm";
import { notFound } from "next/navigation";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { formatKoreanDate, weekLabel } from "@/lib/date";
import { lmsBytes } from "@/lib/bytes";
import {
  compareWeeks,
  vocabPercent,
  type WeekCompare,
} from "@/server/analytics/weekly";
import type { Scope } from "@/server/auth/types";
import { config } from "@/server/config";
import { db as defaultDb } from "@/server/db/client";
import { reportLinkBase } from "@/server/env";
import {
  assessmentResults,
  assessments,
  classWeeks,
  feedbackDrafts,
  lessonRecords,
} from "@/server/db/schema";
import { getWeekBoard } from "@/server/lessons/queries";
import { time } from "@/server/perf/timing";
import type {
  FeedbackStatus,
  FeedbackStudentSummary,
  Issue,
  SelectedFeedback,
} from "@/lib/feedback-types";
import { effectiveText } from "./effective";
import { renderHonorific } from "./honorific";

export type {
  FeedbackStatus,
  FeedbackStudentSummary,
  SelectedFeedback,
} from "@/lib/feedback-types";

type Db = PgDatabase<PgQueryResultHKT>;

export type FeedbackBoard = {
  week: { id: string; classId: string; date: string; topic: string | null };
  students: FeedbackStudentSummary[];
  selected: SelectedFeedback | null;
};

function parseDateOnly(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year!, month! - 1, day!);
}

function addDays(value: string, days: number): Date {
  const date = parseDateOnly(value);
  date.setDate(date.getDate() + days);
  return date;
}

export async function getPreviousWeek(
  classId: string,
  beforeDate: string,
  db: Db = defaultDb,
): Promise<{ id: string; date: string } | null> {
  const [row] = await db
    .select({ id: classWeeks.id, date: classWeeks.date })
    .from(classWeeks)
    .where(
      and(eq(classWeeks.classId, classId), lt(classWeeks.date, beforeDate)),
    )
    .orderBy(desc(classWeeks.date))
    .limit(1);
  return row ?? null;
}

export async function getPreviousVocabPercent(
  classId: string,
  beforeDate: string,
  studentId: string,
  db: Db,
): Promise<number | null> {
  const prevWeek = await getPreviousWeek(classId, beforeDate, db);
  if (!prevWeek) return null;

  const [assessment] = await db
    .select({ id: assessments.id, maxScore: assessments.maxScore })
    .from(assessments)
    .where(
      and(
        eq(assessments.classWeekId, prevWeek.id),
        eq(assessments.kind, "vocab"),
      ),
    )
    .limit(1);
  if (!assessment) return null;

  const [result] = await db
    .select({ score: assessmentResults.score })
    .from(assessmentResults)
    .where(
      and(
        eq(assessmentResults.assessmentId, assessment.id),
        eq(assessmentResults.studentId, studentId),
      ),
    )
    .limit(1);
  if (!result) return null;

  return vocabPercent(Number(result.score), Number(assessment.maxScore));
}

function vocabText(
  vocab: { percent: number } | null,
  compare: WeekCompare | null,
): string {
  if (!vocab) return config.messageFormat.empty.noVocabTest;
  if (!compare || compare.kind === "none") return `${vocab.percent}%`;
  if (compare.kind === "up") {
    return config.messageFormat.compare.up.replace("{n}", String(compare.diff));
  }
  if (compare.kind === "down") {
    return config.messageFormat.compare.down.replace(
      "{n}",
      String(vocab.percent),
    );
  }
  return config.messageFormat.compare.same;
}

function homeworkText(done: number, total: number): string {
  if (total === 0) return config.messageFormat.empty.noHomework;
  if (done === total) return config.messageFormat.empty.allHomeworkDone;
  return `${done}/${total}개 완료`;
}

// {링크}, {기한}은 공유 링크(Phase 5)가 생기기 전까지 자리수만 맞춘 미리보기 값을 쓴다
function previewLink(): string {
  return reportLinkBase() + "x".repeat(config.share.tokenBytes * 2);
}

function buildWeeklyMessage(input: {
  givenName: string;
  weekDate: string;
  topic: string | null;
  vocab: { percent: number } | null;
  vocabCompare: WeekCompare | null;
  homeworkDone: number;
  homeworkTotal: number;
  strength: string;
  improve: string;
}): { text: string; bytes: number; overLimit: boolean } {
  const expiry = addDays(input.weekDate, config.share.expiresInDays);
  const text = config.messageFormat.weeklyLms
    .replaceAll("{학생명}", input.givenName)
    .replaceAll("{주차}", weekLabel(parseDateOnly(input.weekDate)))
    .replaceAll("{수업}", input.topic ?? "")
    .replaceAll("{어휘}", vocabText(input.vocab, input.vocabCompare))
    .replaceAll("{과제}", homeworkText(input.homeworkDone, input.homeworkTotal))
    .replaceAll("{강점}", input.strength || "(작성 전)")
    .replaceAll("{보완점}", input.improve || "(작성 전)")
    .replaceAll("{링크}", previewLink())
    .replaceAll("{기한}", formatKoreanDate(expiry));

  const bytes = lmsBytes(text);
  return {
    text,
    bytes,
    overLimit: bytes > config.messageFormat.limits.lmsBytes,
  };
}

export async function getFeedbackDraftByRecordId(recordId: string, db: Db) {
  const [row] = await db
    .select()
    .from(feedbackDrafts)
    .where(eq(feedbackDrafts.lessonRecordId, recordId))
    .limit(1);
  return row ?? null;
}

async function getFeedbackDraftsByRecordIds(recordIds: string[], db: Db) {
  const rows = recordIds.length
    ? await db
        .select()
        .from(feedbackDrafts)
        .where(inArray(feedbackDrafts.lessonRecordId, recordIds))
    : [];
  return new Map(rows.map((row) => [row.lessonRecordId, row]));
}

type FeedbackBoardBase = {
  weekBoard: Awaited<ReturnType<typeof getWeekBoard>>;
  students: FeedbackStudentSummary[];
  recordIdByStudent: Map<string, string>;
  draftByRecordId: Awaited<ReturnType<typeof getFeedbackDraftsByRecordIds>>;
};

// /t/review/[weekId]가 기본 선택 학생을 고르기 위해 먼저 부르고, 고른 뒤
// getFeedbackBoard에 다시 넘기면 이 조회를 반복하지 않는다
export async function getFeedbackBoardBase(
  scope: Scope,
  weekId: string,
  db: Db = defaultDb,
): Promise<FeedbackBoardBase> {
  const weekBoard = await time("db:getWeekBoard", () =>
    getWeekBoard(scope, weekId, db),
  );
  const studentIds = weekBoard.students.map((s) => s.id);

  const recordRows = studentIds.length
    ? await time("db:feedbackLessonRecords", () =>
        db
          .select({
            id: lessonRecords.id,
            studentId: lessonRecords.studentId,
          })
          .from(lessonRecords)
          .where(eq(lessonRecords.classWeekId, weekId)),
      )
    : [];
  const recordIdByStudent = new Map(recordRows.map((r) => [r.studentId, r.id]));

  const draftByRecordId = await time(
    "db:feedbackDraftBatch",
    () =>
      getFeedbackDraftsByRecordIds(
        recordRows.map((r) => r.id),
        db,
      ),
    { count: recordRows.length },
  );

  function statusFor(
    student: (typeof weekBoard.students)[number],
  ): FeedbackStatus {
    if (student.attendance === "absent") return "absent";
    const recordId = recordIdByStudent.get(student.id);
    const draft = recordId ? draftByRecordId.get(recordId) : null;
    if (!draft) return "not_started";
    return draft.status as FeedbackStatus;
  }

  const students = weekBoard.students.map((s) => ({
    id: s.id,
    name: s.name,
    givenName: s.givenName,
    status: statusFor(s),
  }));

  return { weekBoard, students, recordIdByStudent, draftByRecordId };
}

export async function getFeedbackBoard(
  scope: Scope,
  weekId: string,
  selectedStudentId?: string,
  db: Db = defaultDb,
  base?: FeedbackBoardBase,
): Promise<FeedbackBoard> {
  const { weekBoard, students, recordIdByStudent, draftByRecordId } =
    base ?? (await getFeedbackBoardBase(scope, weekId, db));

  let selected: SelectedFeedback | null = null;
  if (selectedStudentId) {
    const student = weekBoard.students.find((s) => s.id === selectedStudentId);
    if (!student) {
      notFound();
    }

    const recordId = recordIdByStudent.get(student.id) ?? null;
    const draft = recordId ? draftByRecordId.get(recordId) : null;
    const effective = draft
      ? effectiveText(draft)
      : { strength: "", improve: "", comment: "" };

    const vocabAssessment = weekBoard.assessments.find(
      (a) => a.kind === "vocab",
    );
    const vocabScore = vocabAssessment
      ? student.scores[vocabAssessment.id]
      : undefined;
    const vocab =
      vocabAssessment && vocabScore !== undefined
        ? {
            score: vocabScore,
            maxScore: vocabAssessment.maxScore,
            percent: vocabPercent(vocabScore, vocabAssessment.maxScore),
          }
        : null;
    const vocabCompare = vocab
      ? compareWeeks(
          vocab.percent,
          await time("db:getPreviousVocabPercent", () =>
            getPreviousVocabPercent(
              weekBoard.week.classId,
              weekBoard.week.date,
              student.id,
              db,
            ),
          ),
        )
      : null;

    const homeworkDone = student.dueAssignments.filter((a) => a.done).length;
    const homeworkTotal = student.dueAssignments.length;

    const honorificPreview = {
      strength: renderHonorific(effective.strength, student.givenName),
      improve: renderHonorific(effective.improve, student.givenName),
      comment: renderHonorific(effective.comment, student.givenName),
    };

    const message = buildWeeklyMessage({
      givenName: student.givenName,
      weekDate: weekBoard.week.date,
      topic: weekBoard.week.topic,
      vocab,
      vocabCompare,
      homeworkDone,
      homeworkTotal,
      strength: honorificPreview.strength,
      improve: honorificPreview.improve,
    });

    selected = {
      student: {
        id: student.id,
        name: student.name,
        givenName: student.givenName,
      },
      source: {
        attendance: student.attendance as "present" | "late" | "absent" | null,
        memo: student.memo,
        vocab,
        homework: { done: homeworkDone, total: homeworkTotal },
      },
      draft: {
        id: draft?.id ?? null,
        status:
          students.find((s) => s.id === student.id)?.status ?? "not_started",
        strength: effective.strength,
        improve: effective.improve,
        comment: effective.comment,
      },
      issues: (draft?.issues as Issue[] | undefined) ?? [],
      honorificPreview,
      message,
    };
  }

  return {
    week: {
      id: weekBoard.week.id,
      classId: weekBoard.week.classId,
      date: weekBoard.week.date,
      topic: weekBoard.week.topic,
    },
    students,
    selected,
  };
}
