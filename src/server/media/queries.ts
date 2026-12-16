import "server-only";
import { and, desc, eq, isNull } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import type { Scope } from "@/server/auth/types";
import { db as defaultDb } from "@/server/db/client";
import { assignments, mediaAssets } from "@/server/db/schema";
import { getWeekBoard } from "@/server/lessons/queries";
import { createSignedUrls } from "./storage";
import { correctionStagesByStudent, type CorrectionStage } from "./matrix";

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
