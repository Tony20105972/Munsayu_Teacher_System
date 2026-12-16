import { and, eq, inArray } from "drizzle-orm";
import { notFound } from "next/navigation";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { assertCanWriteClass } from "@/server/auth/scope";
import type { Scope } from "@/server/auth/types";
import { audit } from "@/server/audit";
import { db as defaultDb } from "@/server/db/client";
import { classes, feedbackDrafts, lessonRecords } from "@/server/db/schema";
import { getWeek, saveRecord } from "@/server/lessons/queries";
import { getFeedbackDraftByRecordId, getPreviousWeek } from "./board";
import { validateFeedbackDraft, type FeedbackInput } from "./validate";

type Db = PgDatabase<PgQueryResultHKT>;

async function classBranchId(
  classId: string,
  db: Db,
): Promise<string | undefined> {
  const [row] = await db
    .select({ branchId: classes.branchId })
    .from(classes)
    .where(eq(classes.id, classId))
    .limit(1);
  return row?.branchId;
}

async function getRecordId(
  scope: Scope,
  weekId: string,
  studentId: string,
  db: Db,
): Promise<string> {
  const [existing] = await db
    .select({ id: lessonRecords.id })
    .from(lessonRecords)
    .where(
      and(
        eq(lessonRecords.classWeekId, weekId),
        eq(lessonRecords.studentId, studentId),
      ),
    )
    .limit(1);
  if (existing) return existing.id;
  return saveRecord(scope, weekId, studentId, {}, db);
}

async function getAttendance(
  weekId: string,
  studentId: string,
  db: Db,
): Promise<string> {
  const [record] = await db
    .select({ attendance: lessonRecords.attendance })
    .from(lessonRecords)
    .where(
      and(
        eq(lessonRecords.classWeekId, weekId),
        eq(lessonRecords.studentId, studentId),
      ),
    )
    .limit(1);
  return record?.attendance ?? "present";
}

// draftId로부터 scope, 쓰기 권한, branchId, studentId를 함께 구한다
export async function loadDraftContext(scope: Scope, draftId: string, db: Db) {
  const [draft] = await db
    .select()
    .from(feedbackDrafts)
    .where(eq(feedbackDrafts.id, draftId))
    .limit(1);
  if (!draft) {
    notFound();
  }
  const [record] = await db
    .select({
      classWeekId: lessonRecords.classWeekId,
      studentId: lessonRecords.studentId,
    })
    .from(lessonRecords)
    .where(eq(lessonRecords.id, draft.lessonRecordId))
    .limit(1);
  if (!record) {
    notFound();
  }
  const week = await getWeek(scope, record.classWeekId, db);
  await assertCanWriteClass(scope, week.classId, db);
  const branchId = await classBranchId(week.classId, db);
  return { draft, week, studentId: record.studentId, branchId };
}

export async function saveFeedback(
  scope: Scope,
  weekId: string,
  studentId: string,
  input: FeedbackInput,
  db: Db = defaultDb,
): Promise<void> {
  const week = await getWeek(scope, weekId, db);
  await assertCanWriteClass(scope, week.classId, db);
  if ((await getAttendance(weekId, studentId, db)) === "absent") {
    throw new Error("결석한 학생은 피드백을 쓰지 않습니다");
  }
  const recordId = await getRecordId(scope, weekId, studentId, db);
  const existing = await getFeedbackDraftByRecordId(recordId, db);
  if (existing?.status === "approved") {
    throw new Error("승인된 피드백은 승인 취소 후 고칠 수 있습니다");
  }

  const { ok, issues } = validateFeedbackDraft(input);
  const status = ok ? "draft" : "needs_fix";
  const branchId = await classBranchId(week.classId, db);

  if (existing) {
    // approvedAt/approvedBy는 승인 취소로 지우지 않는다 (한 번이라도 승인됐었는지의 기록).
    // 그 기록이 있는 채로 다시 고치면 feedback.edit를 남긴다
    await db
      .update(feedbackDrafts)
      .set({
        finalStrength: input.strength,
        finalImprove: input.improve,
        finalComment: input.comment,
        status,
        issues,
        writtenBy: scope.staffId,
        updatedAt: new Date(),
      })
      .where(eq(feedbackDrafts.id, existing.id));

    if (existing.approvedAt !== null) {
      await audit(db, {
        actorStaffId: scope.staffId,
        action: "feedback.edit",
        targetType: "feedback_draft",
        targetId: existing.id,
        branchId,
      });
    }
    return;
  }

  const [created] = await db
    .insert(feedbackDrafts)
    .values({
      lessonRecordId: recordId,
      finalStrength: input.strength,
      finalImprove: input.improve,
      finalComment: input.comment,
      status,
      issues,
      writtenBy: scope.staffId,
    })
    .returning({ id: feedbackDrafts.id });

  await audit(db, {
    actorStaffId: scope.staffId,
    action: "feedback.create",
    targetType: "feedback_draft",
    targetId: created!.id,
    branchId,
  });
}

export async function approve(
  scope: Scope,
  draftId: string,
  db: Db = defaultDb,
): Promise<void> {
  const { draft, branchId } = await loadDraftContext(scope, draftId, db);
  if (draft.status !== "draft") {
    throw new Error("검사를 통과해야 승인할 수 있습니다");
  }

  await db
    .update(feedbackDrafts)
    .set({
      status: "approved",
      approvedBy: scope.staffId,
      approvedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(feedbackDrafts.id, draftId));

  await audit(db, {
    actorStaffId: scope.staffId,
    action: "feedback.approve",
    targetType: "feedback_draft",
    targetId: draftId,
    branchId,
  });
}

export async function approveAll(
  scope: Scope,
  weekId: string,
  db: Db = defaultDb,
): Promise<number> {
  const week = await getWeek(scope, weekId, db);
  await assertCanWriteClass(scope, week.classId, db);

  const rows = await db
    .select({ id: feedbackDrafts.id })
    .from(feedbackDrafts)
    .innerJoin(
      lessonRecords,
      eq(lessonRecords.id, feedbackDrafts.lessonRecordId),
    )
    .where(
      and(
        eq(lessonRecords.classWeekId, weekId),
        eq(feedbackDrafts.status, "draft"),
      ),
    );
  if (rows.length === 0) return 0;

  const ids = rows.map((r) => r.id);
  await db
    .update(feedbackDrafts)
    .set({
      status: "approved",
      approvedBy: scope.staffId,
      approvedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(inArray(feedbackDrafts.id, ids));

  const branchId = await classBranchId(week.classId, db);
  await audit(db, {
    actorStaffId: scope.staffId,
    action: "feedback.approve",
    targetType: "class_week",
    targetId: weekId,
    branchId,
    summary: { count: ids.length },
  });

  return ids.length;
}

export async function unapprove(
  scope: Scope,
  draftId: string,
  db: Db = defaultDb,
): Promise<void> {
  const { draft, branchId } = await loadDraftContext(scope, draftId, db);
  if (draft.status !== "approved") return;
  const { ok, issues } = validateFeedbackDraft({
    strength: draft.finalStrength,
    improve: draft.finalImprove,
    comment: draft.finalComment,
  });

  await db
    .update(feedbackDrafts)
    .set({
      status: ok ? "draft" : "needs_fix",
      issues,
      updatedAt: new Date(),
    })
    .where(eq(feedbackDrafts.id, draftId));

  await audit(db, {
    actorStaffId: scope.staffId,
    action: "feedback.unapprove",
    targetType: "feedback_draft",
    targetId: draftId,
    branchId,
  });
}

export async function copyFromLastWeek(
  scope: Scope,
  weekId: string,
  studentId: string,
  db: Db = defaultDb,
): Promise<FeedbackInput | null> {
  const week = await getWeek(scope, weekId, db);
  const prevWeek = await getPreviousWeek(week.classId, week.date, db);
  if (!prevWeek) return null;

  const [prevRecord] = await db
    .select({ id: lessonRecords.id })
    .from(lessonRecords)
    .where(
      and(
        eq(lessonRecords.classWeekId, prevWeek.id),
        eq(lessonRecords.studentId, studentId),
      ),
    )
    .limit(1);
  if (!prevRecord) return null;

  const draft = await getFeedbackDraftByRecordId(prevRecord.id, db);
  if (!draft) return null;

  return {
    strength: draft.finalStrength,
    improve: draft.finalImprove,
    comment: draft.finalComment,
  };
}
