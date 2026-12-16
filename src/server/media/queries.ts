import "server-only";
import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { weekLabel } from "@/lib/date";
import type { Scope } from "@/server/auth/types";
import { assertStudent } from "@/server/auth/scope";
import { db as defaultDb } from "@/server/db/client";
import { assignments, classWeeks, mediaAssets } from "@/server/db/schema";
import { getWeekBoard } from "@/server/lessons/queries";
import { createSignedUrls } from "./storage";
import { correctionStagesByStudent, type CorrectionStage } from "./matrix";

function parseDateOnly(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year!, month! - 1, day!);
}

type Db = PgDatabase<PgQueryResultHKT>;

export type PhotosBoard = {
  classId: string;
  weekId: string;
  students: { id: string; name: string }[];
  assignmentOptions: { id: string; title: string }[];
  recent: {
    id: string;
    kind: "correction" | "worksheet" | "board" | "other";
    stage: CorrectionStage | null;
    studentName: string;
    thumbUrl: string | null;
    displayUrl: string | null;
  }[];
  matrix: {
    studentId: string;
    name: string;
    attendance: "present" | "late" | "absent" | null;
    stages: CorrectionStage[];
  }[];
};

export async function getPhotosBoard(
  scope: Scope,
  weekId: string,
  db: Db = defaultDb,
): Promise<PhotosBoard> {
  const board = await getWeekBoard(scope, weekId, db);

  const assets = await db
    .select()
    .from(mediaAssets)
    .where(
      and(eq(mediaAssets.classWeekId, weekId), isNull(mediaAssets.archivedAt)),
    )
    .orderBy(desc(mediaAssets.createdAt));

  const keys = assets.flatMap((a) => [a.keyDisplay, a.keyThumb]);
  const signed = await createSignedUrls(keys);

  const studentNameById = new Map(board.students.map((s) => [s.id, s.name]));
  const recent = assets.map((a) => ({
    id: a.id,
    kind: a.kind as "correction" | "worksheet" | "board" | "other",
    stage: a.stage as CorrectionStage | null,
    studentName: a.studentId
      ? (studentNameById.get(a.studentId) ?? "")
      : "반 전체 자료",
    thumbUrl: signed[a.keyThumb] ?? null,
    displayUrl: signed[a.keyDisplay] ?? null,
  }));

  const stagesByStudent = correctionStagesByStudent(
    assets,
    board.students.map((s) => s.id),
  );
  const matrix = board.students.map((s) => ({
    studentId: s.id,
    name: s.name,
    attendance: s.attendance as "present" | "late" | "absent" | null,
    stages: stagesByStudent.get(s.id) ?? [],
  }));

  const dueAssignments = await db
    .select({ id: assignments.id, title: assignments.title })
    .from(assignments)
    .where(
      and(
        eq(assignments.classId, board.week.classId),
        eq(assignments.dueDate, board.week.date),
        isNull(assignments.archivedAt),
      ),
    );

  return {
    classId: board.week.classId,
    weekId,
    students: board.students.map((s) => ({ id: s.id, name: s.name })),
    assignmentOptions: dueAssignments,
    recent,
    matrix,
  };
}

export type PortfolioItem = {
  assetId: string;
  weekLabel: string;
  thumbUrl: string | null;
};

// 학생 서랍 '글 모음': 그 학생의 첨삭본 '고쳐 쓴 글' 사진만, 최근 것부터
export async function listStudentPortfolio(
  scope: Scope,
  studentId: string,
  db: Db = defaultDb,
): Promise<PortfolioItem[]> {
  await assertStudent(scope, studentId, db);

  const assets = await db
    .select()
    .from(mediaAssets)
    .where(
      and(
        eq(mediaAssets.studentId, studentId),
        eq(mediaAssets.kind, "correction"),
        eq(mediaAssets.stage, "final"),
        isNull(mediaAssets.archivedAt),
      ),
    )
    .orderBy(desc(mediaAssets.createdAt))
    .limit(12);
  if (assets.length === 0) return [];

  const weekIds = [...new Set(assets.map((a) => a.classWeekId))];
  const weeks = await db
    .select()
    .from(classWeeks)
    .where(inArray(classWeeks.id, weekIds));
  const weekById = new Map(weeks.map((w) => [w.id, w]));

  const signed = await createSignedUrls(assets.map((a) => a.keyThumb));

  return assets.map((a) => {
    const week = weekById.get(a.classWeekId);
    return {
      assetId: a.id,
      weekLabel: week ? weekLabel(parseDateOnly(week.date)) : "",
      thumbUrl: signed[a.keyThumb] ?? null,
    };
  });
}
