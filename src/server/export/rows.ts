import "server-only";
import { and, asc, desc, eq, gte, inArray, isNull, lte, or } from "drizzle-orm";
import { notFound } from "next/navigation";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { formatKoreanDate, weekLabel } from "@/lib/date";
import { lmsBytes } from "@/lib/bytes";
import { formatPhone } from "@/lib/phone";
import { vocabPercent } from "@/server/analytics/weekly";
import { audit } from "@/server/audit";
import { assertCanWriteClass, assertClass } from "@/server/auth/scope";
import type { Scope } from "@/server/auth/types";
import { config } from "@/server/config";
import { db as defaultDb } from "@/server/db/client";
import { reportLinkBase } from "@/server/env";
import {
  assessmentResults,
  assessments,
  assignments,
  assignmentStatus,
  classWeeks,
  classes,
  enrollments,
  exportBatches,
  exportHandoffs,
  exportRows,
  feedbackDrafts,
  guardians,
  lessonRecords,
  shareLinks,
  shareViews,
  students,
} from "@/server/db/schema";
import { effectiveText } from "@/server/feedback/effective";
import { renderHonorific } from "@/server/feedback/honorific";
import { getWeek } from "@/server/lessons/queries";
import { createToken, hashToken } from "@/server/report/tokens";

type Db = PgDatabase<PgQueryResultHKT>;

export type ExcludeReason =
  "not_approved" | "absent" | "no_memo" | "no_contact" | "over_limit";

export const EXCLUDE_REASON_LABEL: Record<ExcludeReason, string> = {
  not_approved: "미승인",
  absent: "결석",
  no_memo: "메모 없음",
  no_contact: "연락처 없음",
  over_limit: "문자 2000바이트 초과",
};

export type ExcludedStudent = {
  studentId: string;
  name: string;
  reason: ExcludeReason;
};

export type WeeklyExportRow = {
  studentId: string;
  guardianId: string;
  shareLinkId: string;
  recipientName: string;
  phone: string;
  // config.classdayExport.weekly.variables(문자 포함) 전부를 키로 가진다
  variables: Record<string, string>;
};

export type SendBoardStudent = { studentId: string; name: string };

export type SendBoardHistoryWeek = {
  weekId: string;
  date: string;
  label: string;
  rowCount: number | null;
  viewRate: number | null;
  exportedAt: string | null;
  sent: boolean;
};

export type SendBoardBatch = {
  id: string;
  rowCount: number;
  exportedAt: string;
  sentMarkedAt: string | null;
};

export type SendBoard = {
  week: { id: string; classId: string; date: string };
  eligible: SendBoardStudent[];
  excluded: ExcludedStudent[];
  duplicateWarning: boolean;
  batch: SendBoardBatch | null;
  linkExpiry: { days: number; dateLabel: string };
  history: SendBoardHistoryWeek[];
};

function parseDateOnly(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year!, month! - 1, day!);
}

function vocabColumnText(vocab: { percent: number } | null): string {
  if (!vocab) return config.messageFormat.empty.noVocabTest;
  return `${vocab.percent}%`;
}

function homeworkColumnText(done: number, total: number): string {
  if (total === 0) return config.messageFormat.empty.noHomework;
  return `${total}개 중 ${done}개 완료`;
}

function fillTemplate(template: string, vars: Record<string, string>): string {
  let text = template;
  for (const [name, value] of Object.entries(vars)) {
    text = text.replaceAll(`{${name}}`, value);
  }
  return text;
}

// base64url(tokenBytes)의 글자 수는 내용과 무관하게 고정이다.
// getSendBoard는 DB에 쓰지 않고 길이만 같은 더미 토큰으로 바이트 수를 미리 확인한다
function dummyToken(): string {
  return "x".repeat(
    Buffer.alloc(config.share.tokenBytes).toString("base64url").length,
  );
}

type ClassRow = {
  branchId: string;
  classdayLabel: string | null;
  name: string;
};
type GuardianRow = { id: string; phone: string; isPrimary: boolean };

type StudentContext = {
  studentId: string;
  name: string;
  givenName: string;
  draftId: string;
  strength: string;
  improve: string;
  vocab: { percent: number } | null;
  homeworkDone: number;
  homeworkTotal: number;
};

type Classified =
  | { ok: true; student: StudentContext }
  | { ok: false; studentId: string; name: string; reason: ExcludeReason };

function pickGuardian(list: GuardianRow[]): GuardianRow {
  return list.find((g) => g.isPrimary) ?? list[0]!;
}

// 내보내기와 발송 완료: 그 반 담당, 또는 그 주 엑셀을 받은 본사나 지점장 (ADR 0018).
// 지점 범위는 부르는 쪽의 getWeek(scope)가 먼저 확인한다
async function assertCanExport(
  scope: Scope,
  weekId: string,
  classId: string,
  db: Db,
): Promise<void> {
  if (scope.kind !== "teacher") {
    const [handoff] = await db
      .select({ id: exportHandoffs.id })
      .from(exportHandoffs)
      .where(
        and(
          eq(exportHandoffs.classWeekId, weekId),
          eq(exportHandoffs.recipientStaffId, scope.staffId),
        ),
      )
      .limit(1);
    if (handoff) {
      // markSent는 getWeek를 거치지 않아 여기서도 지점 범위를 확인한다
      await assertClass(scope, classId, db);
      return;
    }
  }
  await assertCanWriteClass(scope, classId, db);
}

async function classifyStudents(
  scope: Scope,
  weekId: string,
  db: Db,
): Promise<{
  week: { id: string; classId: string; date: string; topic: string | null };
  cls: ClassRow;
  classified: Classified[];
  guardiansByStudent: Map<string, GuardianRow[]>;
}> {
  const week = await getWeek(scope, weekId, db);
  await assertCanExport(scope, week.id, week.classId, db);

  const [cls] = await db
    .select({
      branchId: classes.branchId,
      classdayLabel: classes.classdayLabel,
      name: classes.name,
    })
    .from(classes)
    .where(eq(classes.id, week.classId))
    .limit(1);
  if (!cls) notFound();

  const enrolled = await db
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
        or(isNull(enrollments.endDate), gte(enrollments.endDate, week.date)),
        isNull(students.archivedAt),
      ),
    );
  const studentIds = enrolled.map((s) => s.id);

  const records = studentIds.length
    ? await db
        .select()
        .from(lessonRecords)
        .where(
          and(
            eq(lessonRecords.classWeekId, weekId),
            inArray(lessonRecords.studentId, studentIds),
          ),
        )
    : [];
  const recordByStudent = new Map(records.map((r) => [r.studentId, r]));

  const recordIds = records.map((r) => r.id);
  const drafts = recordIds.length
    ? await db
        .select()
        .from(feedbackDrafts)
        .where(inArray(feedbackDrafts.lessonRecordId, recordIds))
    : [];
  const draftByRecordId = new Map(drafts.map((d) => [d.lessonRecordId, d]));

  const guardianRows = studentIds.length
    ? await db
        .select({
          id: guardians.id,
          studentId: guardians.studentId,
          phone: guardians.phone,
          isPrimary: guardians.isPrimary,
        })
        .from(guardians)
        .where(
          and(
            inArray(guardians.studentId, studentIds),
            eq(guardians.active, true),
          ),
        )
        .orderBy(asc(guardians.createdAt))
    : [];
  const guardiansByStudent = new Map<string, GuardianRow[]>();
  for (const g of guardianRows) {
    const list = guardiansByStudent.get(g.studentId) ?? [];
    list.push({ id: g.id, phone: g.phone, isPrimary: g.isPrimary });
    guardiansByStudent.set(g.studentId, list);
  }

  const [vocabAssessment] = await db
    .select()
    .from(assessments)
    .where(
      and(eq(assessments.classWeekId, weekId), eq(assessments.kind, "vocab")),
    )
    .limit(1);
  const vocabResults =
    vocabAssessment && studentIds.length
      ? await db
          .select()
          .from(assessmentResults)
          .where(
            and(
              eq(assessmentResults.assessmentId, vocabAssessment.id),
              inArray(assessmentResults.studentId, studentIds),
            ),
          )
      : [];
  const vocabByStudent = new Map(vocabResults.map((r) => [r.studentId, r]));

  const dueAssignments = await db
    .select()
    .from(assignments)
    .where(
      and(
        eq(assignments.classId, week.classId),
        eq(assignments.dueDate, week.date),
        isNull(assignments.archivedAt),
      ),
    );
  const statuses =
    dueAssignments.length && studentIds.length
      ? await db
          .select()
          .from(assignmentStatus)
          .where(
            and(
              inArray(
                assignmentStatus.assignmentId,
                dueAssignments.map((a) => a.id),
              ),
              inArray(assignmentStatus.studentId, studentIds),
            ),
          )
      : [];

  // statusFor(src/server/feedback/board.ts)와 같은 우선순위: 결석이 승인 여부보다 먼저다
  const classified: Classified[] = enrolled.map((student) => {
    const record = recordByStudent.get(student.id);
    if (record?.attendance === "absent") {
      return {
        ok: false,
        studentId: student.id,
        name: student.name,
        reason: "absent",
      };
    }
    const draft = record ? draftByRecordId.get(record.id) : undefined;
    if (!draft || draft.status !== "approved") {
      return {
        ok: false,
        studentId: student.id,
        name: student.name,
        reason: "not_approved",
      };
    }
    if (!record!.memo.trim()) {
      return {
        ok: false,
        studentId: student.id,
        name: student.name,
        reason: "no_memo",
      };
    }
    if (!guardiansByStudent.get(student.id)?.length) {
      return {
        ok: false,
        studentId: student.id,
        name: student.name,
        reason: "no_contact",
      };
    }

    const studentDue = dueAssignments.filter(
      (a) => a.studentId === null || a.studentId === student.id,
    );
    const homeworkTotal = studentDue.length;
    const homeworkDone = studentDue.filter((a) =>
      statuses.some(
        (s) => s.assignmentId === a.id && s.studentId === student.id && s.done,
      ),
    ).length;

    const vocabResult = vocabByStudent.get(student.id);
    const vocab =
      vocabAssessment && vocabResult
        ? {
            percent: vocabPercent(
              Number(vocabResult.score),
              Number(vocabAssessment.maxScore),
            ),
          }
        : null;

    const effective = effectiveText(draft);
    return {
      ok: true,
      student: {
        studentId: student.id,
        name: student.name,
        givenName: student.givenName,
        draftId: draft.id,
        strength: renderHonorific(effective.strength, student.givenName),
        improve: renderHonorific(effective.improve, student.givenName),
        vocab,
        homeworkDone,
        homeworkTotal,
      },
    };
  });

  return {
    week: {
      id: week.id,
      classId: week.classId,
      date: week.date,
      topic: week.topic,
    },
    cls: cls!,
    classified,
    guardiansByStudent,
  };
}

function buildVariablesAndMessage(input: {
  student: StudentContext;
  cls: ClassRow;
  week: { date: string; topic: string | null };
  link: string;
  expiresAt: Date;
}): { variables: Record<string, string>; bytes: number } {
  const variables: Record<string, string> = {
    학생명: input.student.name,
    반: input.cls.classdayLabel ?? input.cls.name,
    주차: weekLabel(parseDateOnly(input.week.date)),
    수업: input.week.topic ?? "",
    어휘: vocabColumnText(input.student.vocab),
    과제: homeworkColumnText(
      input.student.homeworkDone,
      input.student.homeworkTotal,
    ),
    강점: input.student.strength,
    보완점: input.student.improve,
    링크: input.link,
    기한: formatKoreanDate(input.expiresAt),
  };
  const message = fillTemplate(config.messageFormat.weeklyLms, variables);
  return {
    variables: {
      ...variables,
      [config.classdayExport.weekly.messageVariable]: message,
    },
    bytes: lmsBytes(message),
  };
}

export async function getSendBoard(
  scope: Scope,
  weekId: string,
  db: Db = defaultDb,
): Promise<SendBoard> {
  const { week, cls, classified } = await classifyStudents(scope, weekId, db);

  const eligible: SendBoardStudent[] = [];
  const excluded: ExcludedStudent[] = [];
  const expiresAtPreview = new Date(
    Date.now() + config.share.expiresInDays * 24 * 60 * 60 * 1000,
  );
  for (const item of classified) {
    if (!item.ok) {
      excluded.push({
        studentId: item.studentId,
        name: item.name,
        reason: item.reason,
      });
      continue;
    }
    const link = reportLinkBase() + dummyToken();
    const { bytes } = buildVariablesAndMessage({
      student: item.student,
      cls,
      week,
      link,
      expiresAt: expiresAtPreview,
    });
    if (bytes > config.messageFormat.limits.lmsBytes) {
      excluded.push({
        studentId: item.student.studentId,
        name: item.student.name,
        reason: "over_limit",
      });
      continue;
    }
    eligible.push({
      studentId: item.student.studentId,
      name: item.student.name,
    });
  }

  const [currentBatch] = await db
    .select()
    .from(exportBatches)
    .where(
      and(
        eq(exportBatches.classWeekId, weekId),
        eq(exportBatches.kind, "weekly"),
      ),
    )
    .orderBy(desc(exportBatches.exportedAt))
    .limit(1);

  const recentWeeks = await db
    .select({ id: classWeeks.id, date: classWeeks.date })
    .from(classWeeks)
    .where(eq(classWeeks.classId, week.classId))
    .orderBy(desc(classWeeks.date))
    .limit(8);

  const history: SendBoardHistoryWeek[] = [];
  for (const w of recentWeeks) {
    const [batch] = await db
      .select()
      .from(exportBatches)
      .where(
        and(
          eq(exportBatches.classWeekId, w.id),
          eq(exportBatches.kind, "weekly"),
        ),
      )
      .orderBy(desc(exportBatches.exportedAt))
      .limit(1);
    if (!batch) {
      history.push({
        weekId: w.id,
        date: w.date,
        label: weekLabel(parseDateOnly(w.date)),
        rowCount: null,
        viewRate: null,
        exportedAt: null,
        sent: false,
      });
      continue;
    }
    const linkIds = (
      await db
        .select({ shareLinkId: exportRows.shareLinkId })
        .from(exportRows)
        .where(eq(exportRows.exportBatchId, batch.id))
    ).map((r) => r.shareLinkId);
    const viewedLinkIds = new Set(
      linkIds.length
        ? (
            await db
              .select({ shareLinkId: shareViews.shareLinkId })
              .from(shareViews)
              .where(inArray(shareViews.shareLinkId, linkIds))
          ).map((r) => r.shareLinkId)
        : [],
    );
    history.push({
      weekId: w.id,
      date: w.date,
      label: weekLabel(parseDateOnly(w.date)),
      rowCount: batch.rowCount,
      viewRate: batch.rowCount > 0 ? viewedLinkIds.size / batch.rowCount : 0,
      exportedAt: batch.exportedAt.toISOString(),
      sent: batch.sentMarkedAt !== null,
    });
  }

  return {
    week: { id: week.id, classId: week.classId, date: week.date },
    eligible,
    excluded,
    duplicateWarning: !!currentBatch,
    batch: currentBatch
      ? {
          id: currentBatch.id,
          rowCount: currentBatch.rowCount,
          exportedAt: currentBatch.exportedAt.toISOString(),
          sentMarkedAt: currentBatch.sentMarkedAt?.toISOString() ?? null,
        }
      : null,
    linkExpiry: {
      days: config.share.expiresInDays,
      dateLabel: formatKoreanDate(expiresAtPreview),
    },
    history,
  };
}

export async function buildWeeklyRows(
  scope: Scope,
  weekId: string,
  db: Db,
): Promise<{
  week: { id: string; classId: string; branchId: string; date: string };
  rows: WeeklyExportRow[];
  excluded: ExcludedStudent[];
}> {
  const { week, cls, classified, guardiansByStudent } = await classifyStudents(
    scope,
    weekId,
    db,
  );

  const rows: WeeklyExportRow[] = [];
  const excluded: ExcludedStudent[] = [];

  for (const item of classified) {
    if (!item.ok) {
      excluded.push({
        studentId: item.studentId,
        name: item.name,
        reason: item.reason,
      });
      continue;
    }

    const token = createToken();
    const link = reportLinkBase() + token;
    const expiresAt = new Date(
      Date.now() + config.share.expiresInDays * 24 * 60 * 60 * 1000,
    );
    const { variables, bytes } = buildVariablesAndMessage({
      student: item.student,
      cls,
      week,
      link,
      expiresAt,
    });
    if (bytes > config.messageFormat.limits.lmsBytes) {
      excluded.push({
        studentId: item.student.studentId,
        name: item.student.name,
        reason: "over_limit",
      });
      continue;
    }

    const guardian = pickGuardian(
      guardiansByStudent.get(item.student.studentId)!,
    );
    const [issued] = await db
      .insert(shareLinks)
      .values({
        targetType: "weekly",
        targetId: item.student.draftId,
        studentId: item.student.studentId,
        tokenHash: hashToken(token),
        expiresAt,
        createdBy: scope.staffId,
      })
      .returning({ id: shareLinks.id });

    rows.push({
      studentId: item.student.studentId,
      guardianId: guardian.id,
      shareLinkId: issued!.id,
      recipientName: config.classdayExport.recipient.nameFormat.replaceAll(
        "{학생명}",
        item.student.name,
      ),
      phone: formatPhone(guardian.phone),
      variables,
    });
  }

  return {
    week: {
      id: week.id,
      classId: week.classId,
      branchId: cls.branchId,
      date: week.date,
    },
    rows,
    excluded,
  };
}

export async function recordExportBatch(
  scope: Scope,
  input: {
    branchId: string;
    classWeekId: string;
    rows: WeeklyExportRow[];
  },
  db: Db,
): Promise<string> {
  const [batch] = await db
    .insert(exportBatches)
    .values({
      branchId: input.branchId,
      kind: "weekly",
      classWeekId: input.classWeekId,
      rowCount: input.rows.length,
      exportedBy: scope.staffId,
    })
    .returning({ id: exportBatches.id });

  if (input.rows.length > 0) {
    await db.insert(exportRows).values(
      input.rows.map((row) => ({
        exportBatchId: batch!.id,
        studentId: row.studentId,
        guardianId: row.guardianId,
        shareLinkId: row.shareLinkId,
      })),
    );
  }

  await audit(db, {
    actorStaffId: scope.staffId,
    action: "export.weekly",
    targetType: "export_batch",
    targetId: batch!.id,
    branchId: input.branchId,
    summary: { classWeekId: input.classWeekId, rowCount: input.rows.length },
  });

  return batch!.id;
}

export async function markSent(
  scope: Scope,
  batchId: string,
  db: Db = defaultDb,
): Promise<void> {
  const [batch] = await db
    .select()
    .from(exportBatches)
    .where(eq(exportBatches.id, batchId))
    .limit(1);
  if (!batch) notFound();

  if (batch!.classWeekId) {
    const [week] = await db
      .select({ classId: classWeeks.classId })
      .from(classWeeks)
      .where(eq(classWeeks.id, batch!.classWeekId))
      .limit(1);
    if (week) {
      await assertCanExport(scope, batch!.classWeekId, week.classId, db);
    }
  }

  await db
    .update(exportBatches)
    .set({ sentMarkedBy: scope.staffId, sentMarkedAt: new Date() })
    .where(eq(exportBatches.id, batchId));

  await audit(db, {
    actorStaffId: scope.staffId,
    action: "export.mark_sent",
    targetType: "export_batch",
    targetId: batchId,
    branchId: batch!.branchId,
  });
}

// 내려받기 라우트 전용: rows 만들기 + 배치 기록을 한 트랜잭션으로 묶고 파일 이름에 쓸 값을 돌려준다
export async function exportWeekly(
  scope: Scope,
  weekId: string,
  db: Db = defaultDb,
): Promise<{ className: string; weekDate: string; rows: WeeklyExportRow[] }> {
  return db.transaction(async (tx) => {
    const built = await buildWeeklyRows(scope, weekId, tx);
    await recordExportBatch(
      scope,
      {
        branchId: built.week.branchId,
        classWeekId: built.week.id,
        rows: built.rows,
      },
      tx,
    );

    const [cls] = await tx
      .select({ name: classes.name })
      .from(classes)
      .where(eq(classes.id, built.week.classId))
      .limit(1);
    if (!cls) notFound();

    return {
      className: cls!.name,
      weekDate: built.week.date,
      rows: built.rows,
    };
  });
}
