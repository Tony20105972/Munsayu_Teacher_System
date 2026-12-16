import "server-only";
import { and, eq, inArray, isNull } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { weekLabel } from "@/lib/date";
import type { Scope } from "@/server/auth/types";
import { studentCondition } from "@/server/auth/scope";
import { db as defaultDb } from "@/server/db/client";
import {
  exportBatches,
  exportRows,
  mediaAssets,
  shareViews,
  students,
} from "@/server/db/schema";
import { getFeedbackBoard, getPreviousWeek } from "@/server/feedback/board";
import { correctionStagesByStudent } from "@/server/media/matrix";
import { getWeekBoard } from "@/server/lessons/queries";

type Db = PgDatabase<PgQueryResultHKT>;

function parseDateOnly(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year!, month! - 1, day!);
}

export type HomeStepKey =
  "record" | "photos" | "feedback" | "approve" | "export" | "sent";

export type HomeStep = {
  key: HomeStepKey;
  label: string;
  state: "done" | "current" | "pending";
  detail: string;
  href: string;
};

export type HomeTodo = {
  studentId: string;
  label: string;
  href: string;
};

export type HomeLastWeekView = {
  studentId: string;
  name: string;
  viewedAt: string | null;
};

export type HomeBoard = {
  week: { id: string; classId: string; date: string; topic: string | null };
  steps: HomeStep[];
  stats: {
    recordDone: number;
    recordTotal: number;
    photoDone: number;
    photoTotal: number;
    feedbackPending: number;
    lastWeekViewed: number;
    lastWeekTotal: number;
  };
  todos: HomeTodo[];
  lastWeek: { label: string | null; views: HomeLastWeekView[] };
};

function stepState(done: boolean, isFirstPending: boolean): HomeStep["state"] {
  if (done) return "done";
  return isFirstPending ? "current" : "pending";
}

export async function getHomeBoard(
  scope: Scope,
  weekId: string,
  db: Db = defaultDb,
): Promise<HomeBoard> {
  const weekBoard = await getWeekBoard(scope, weekId, db);
  const nonAbsent = weekBoard.students.filter((s) => s.attendance !== "absent");
  const nonAbsentIds = nonAbsent.map((s) => s.id);

  const recordDone = weekBoard.students.filter(
    (s) => s.attendance !== null,
  ).length;
  const recordTotal = weekBoard.students.length;

  const assets = nonAbsentIds.length
    ? await db
        .select()
        .from(mediaAssets)
        .where(
          and(
            eq(mediaAssets.classWeekId, weekId),
            isNull(mediaAssets.archivedAt),
          ),
        )
    : [];
  const stagesByStudent = correctionStagesByStudent(assets, nonAbsentIds);
  const photoDone = nonAbsentIds.filter((id) =>
    (stagesByStudent.get(id) ?? []).includes("final"),
  ).length;
  const photoTotal = nonAbsentIds.length;

  const feedbackBoard = await getFeedbackBoard(scope, weekId, undefined, db);
  const statusByStudent = new Map(
    feedbackBoard.students.map((s) => [s.id, s.status]),
  );
  const feedbackPending = nonAbsentIds.filter(
    (id) => statusByStudent.get(id) === "not_started",
  ).length;
  const needsFixIds = nonAbsentIds.filter(
    (id) => statusByStudent.get(id) === "needs_fix",
  );
  const approvedCount = nonAbsentIds.filter(
    (id) => statusByStudent.get(id) === "approved",
  ).length;

  const [currentBatch] = await db
    .select()
    .from(exportBatches)
    .where(
      and(
        eq(exportBatches.classWeekId, weekId),
        eq(exportBatches.kind, "weekly"),
      ),
    )
    .limit(1);
  const exported = !!currentBatch;
  const sent =
    currentBatch?.sentMarkedAt !== null &&
    currentBatch?.sentMarkedAt !== undefined;

  const recordStepDone = recordTotal > 0 && recordDone === recordTotal;
  const photoStepDone = photoTotal === 0 || photoDone === photoTotal;
  const feedbackStepDone = nonAbsentIds.length === 0 || feedbackPending === 0;
  const approveStepDone =
    nonAbsentIds.length > 0 && approvedCount === nonAbsentIds.length;

  const stepsBase: {
    key: HomeStepKey;
    label: string;
    done: boolean;
    detail: string;
    href: string;
  }[] = [
    {
      key: "record",
      label: "수업 기록",
      done: recordStepDone,
      detail: `${recordDone}/${recordTotal}명`,
      href: `/t/record/${weekId}`,
    },
    {
      key: "photos",
      label: "원고 사진",
      done: photoStepDone,
      detail: `${photoDone}/${photoTotal}명`,
      href: "/t/photos",
    },
    {
      key: "feedback",
      label: "피드백 작성",
      done: feedbackStepDone,
      detail: `${nonAbsentIds.length - feedbackPending}/${nonAbsentIds.length}명`,
      href: `/t/review/${weekId}`,
    },
    {
      key: "approve",
      label: "승인",
      done: approveStepDone,
      detail: `${approvedCount}/${nonAbsentIds.length}명 승인`,
      href: `/t/review/${weekId}`,
    },
    {
      key: "export",
      label: "엑셀 내보내기",
      done: exported,
      detail: exported ? "내보냄" : "대기",
      href: `/t/send/${weekId}`,
    },
    {
      key: "sent",
      label: "발송 완료",
      done: sent,
      detail: sent ? "완료" : "대기",
      href: `/t/send/${weekId}`,
    },
  ];
  let firstPendingFound = false;
  const steps: HomeStep[] = stepsBase.map((s) => {
    const isFirstPending = !s.done && !firstPendingFound;
    if (isFirstPending) firstPendingFound = true;
    return {
      key: s.key,
      label: s.label,
      detail: s.detail,
      href: s.href,
      state: stepState(s.done, isFirstPending),
    };
  });

  const todos: HomeTodo[] = [];
  const nameById = new Map(weekBoard.students.map((s) => [s.id, s.name]));
  for (const id of needsFixIds) {
    if (todos.length >= 6) break;
    todos.push({
      studentId: id,
      label: `${nameById.get(id)} 검사 경고`,
      href: `/t/review/${weekId}?student=${id}`,
    });
  }
  for (const s of nonAbsent) {
    if (todos.length >= 6) break;
    if (statusByStudent.get(s.id) === "not_started") {
      todos.push({
        studentId: s.id,
        label: `${s.name} 피드백 작성 전`,
        href: `/t/review/${weekId}?student=${s.id}`,
      });
    }
  }
  for (const s of nonAbsent) {
    if (todos.length >= 6) break;
    if (!s.memo.trim()) {
      todos.push({
        studentId: s.id,
        label: `${s.name} 메모 비어 있음`,
        href: `/t/record/${weekId}`,
      });
    }
  }
  for (const id of nonAbsentIds) {
    if (todos.length >= 6) break;
    if (!(stagesByStudent.get(id) ?? []).includes("final")) {
      todos.push({
        studentId: id,
        label: `${nameById.get(id)} 첨삭본 고쳐 쓴 글 없음`,
        href: "/t/photos",
      });
    }
  }

  const prevWeek = await getPreviousWeek(
    weekBoard.week.classId,
    weekBoard.week.date,
    db,
  );
  let lastWeek: HomeBoard["lastWeek"] = { label: null, views: [] };
  if (prevWeek) {
    const prevWeekLabel = weekLabel(parseDateOnly(prevWeek.date));
    lastWeek = { label: prevWeekLabel, views: [] };
    const [prevBatch] = await db
      .select()
      .from(exportBatches)
      .where(
        and(
          eq(exportBatches.classWeekId, prevWeek.id),
          eq(exportBatches.kind, "weekly"),
        ),
      )
      .limit(1);
    if (prevBatch) {
      const rows = await db
        .select({
          studentId: exportRows.studentId,
          shareLinkId: exportRows.shareLinkId,
        })
        .from(exportRows)
        .where(eq(exportRows.exportBatchId, prevBatch.id));
      const linkIds = rows.map((r) => r.shareLinkId);
      const views = linkIds.length
        ? await db
            .select()
            .from(shareViews)
            .where(inArray(shareViews.shareLinkId, linkIds))
        : [];
      const viewedAtByLink = new Map<string, string>();
      for (const v of views) {
        const prevViewedAt = viewedAtByLink.get(v.shareLinkId);
        const iso = v.viewedAt.toISOString();
        if (!prevViewedAt || iso < prevViewedAt) {
          viewedAtByLink.set(v.shareLinkId, iso);
        }
      }
      const studentIds = rows.map((r) => r.studentId);
      const studentRows = studentIds.length
        ? await db
            .select({ id: students.id, name: students.name })
            .from(students)
            .where(
              and(
                inArray(students.id, studentIds),
                studentCondition(scope, students.id, db),
              ),
            )
        : [];
      const studentNameById = new Map(studentRows.map((s) => [s.id, s.name]));
      lastWeek = {
        label: prevWeekLabel,
        views: rows.map((r) => ({
          studentId: r.studentId,
          name: studentNameById.get(r.studentId) ?? "",
          viewedAt: viewedAtByLink.get(r.shareLinkId) ?? null,
        })),
      };
    }
  }

  return {
    week: {
      id: weekBoard.week.id,
      classId: weekBoard.week.classId,
      date: weekBoard.week.date,
      topic: weekBoard.week.topic,
    },
    steps,
    stats: {
      recordDone,
      recordTotal,
      photoDone,
      photoTotal,
      feedbackPending,
      lastWeekViewed: lastWeek.views.filter((v) => v.viewedAt).length,
      lastWeekTotal: lastWeek.views.length,
    },
    todos,
    lastWeek,
  };
}
