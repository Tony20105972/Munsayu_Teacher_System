import "server-only";
import { and, asc, desc, eq, inArray, isNull, or } from "drizzle-orm";
import { notFound } from "next/navigation";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { formatKoreanDate, weekLabel } from "@/lib/date";
import type { WeeklyReportView, WritingStage } from "@/lib/report-types";
import type { Scope } from "@/server/auth/types";
import { assertStudent } from "@/server/auth/scope";
import { config } from "@/server/config";
import { db as defaultDb } from "@/server/db/client";
import {
  assessmentResults,
  assessments,
  assignments,
  assignmentStatus,
  branches,
  classWeeks,
  classes,
  feedbackDrafts,
  lessonRecords,
  mediaAssets,
  reportMedia,
  shareLinks,
  shareViews,
  staff,
  students,
} from "@/server/db/schema";
import {
  compareWeeks,
  vocabPercent,
  type WeekCompare,
} from "@/server/analytics/weekly";
import { loadDraftContext } from "@/server/feedback/actions";
import { getPreviousVocabPercent } from "@/server/feedback/board";
import { effectiveText } from "@/server/feedback/effective";
import { renderHonorific } from "@/server/feedback/honorific";
import { createSignedUrls } from "@/server/media/storage";
import { defaultIncluded } from "./media-selection";
import { hashToken } from "./tokens";

type Db = PgDatabase<PgQueryResultHKT>;
type Stage = WritingStage;

export type { WeeklyReportView } from "@/lib/report-types";

function parseDateOnly(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year!, month! - 1, day!);
}

function addDays(value: string, days: number): Date {
  const date = parseDateOnly(value);
  date.setDate(date.getDate() + days);
  return date;
}

function vocabKpi(
  vocab: { percent: number } | null,
  compare: WeekCompare | null,
): { value: string; note: string | null } {
  if (!vocab) {
    return { value: "—", note: config.messageFormat.empty.noVocabTest };
  }
  const value = `${vocab.percent}%`;
  if (!compare || compare.kind === "none") {
    return { value, note: null };
  }
  if (compare.kind === "up") {
    return {
      value,
      note: config.messageFormat.compare.up.replace(
        "{n}",
        String(compare.diff),
      ),
    };
  }
  if (compare.kind === "down") {
    // 점수가 내려간 주는 평가하는 말 없이 숫자만 (AGENTS.md 학부모 문장 규칙)
    return {
      value,
      note: config.messageFormat.compare.down.replace(
        "{n}",
        String(vocab.percent),
      ),
    };
  }
  return { value, note: config.messageFormat.compare.same };
}

function homeworkKpi(
  done: number,
  total: number,
): { value: string; note: string | null } {
  if (total === 0) {
    return { value: "—", note: config.messageFormat.empty.noHomework };
  }
  if (done === total) {
    return {
      value: `${done}/${total}`,
      note: config.messageFormat.empty.allHomeworkDone,
    };
  }
  return { value: `${done}/${total}`, note: null };
}

const STAGE_ORDER: Stage[] = ["draft", "marked", "final"];

// 처음 열리는 탭: 첨삭 사진이 있으면 첨삭, 없으면 있는 것 중 마지막 단계
function pickDefaultTab(stages: Partial<Record<Stage, unknown>>): Stage {
  if (stages.marked) return "marked";
  const present = STAGE_ORDER.filter((stage) => stages[stage]);
  return present[present.length - 1]!;
}

export async function buildWeeklyView(
  db: Db,
  draftId: string,
  opts: { mode: "parent" | "preview" },
): Promise<WeeklyReportView> {
  const [draft] = await db
    .select()
    .from(feedbackDrafts)
    .where(eq(feedbackDrafts.id, draftId))
    .limit(1);
  if (!draft) {
    notFound();
  }
  if (opts.mode === "parent" && draft.status !== "approved") {
    throw new Error("승인된 피드백만 리포트로 나갑니다");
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

  const [week] = await db
    .select()
    .from(classWeeks)
    .where(eq(classWeeks.id, record.classWeekId))
    .limit(1);
  if (!week) {
    notFound();
  }

  const [cls] = await db
    .select()
    .from(classes)
    .where(eq(classes.id, week.classId))
    .limit(1);
  if (!cls) {
    notFound();
  }

  const [branch] = await db
    .select()
    .from(branches)
    .where(eq(branches.id, cls.branchId))
    .limit(1);
  if (!branch) {
    notFound();
  }

  const [student] = await db
    .select()
    .from(students)
    .where(eq(students.id, record.studentId))
    .limit(1);
  if (!student) {
    notFound();
  }

  const writer = draft.writtenBy
    ? (
        await db
          .select({ name: staff.name })
          .from(staff)
          .where(eq(staff.id, draft.writtenBy))
          .limit(1)
      )[0]
    : undefined;

  const effective = effectiveText(draft);
  const honorific = {
    strength: renderHonorific(effective.strength, student.givenName),
    improve: renderHonorific(effective.improve, student.givenName),
    comment: renderHonorific(effective.comment, student.givenName),
  };

  const [vocabAssessment] = await db
    .select()
    .from(assessments)
    .where(
      and(eq(assessments.classWeekId, week.id), eq(assessments.kind, "vocab")),
    )
    .limit(1);
  let vocab: { percent: number } | null = null;
  let vocabCompare: WeekCompare | null = null;
  if (vocabAssessment) {
    const [result] = await db
      .select({ score: assessmentResults.score })
      .from(assessmentResults)
      .where(
        and(
          eq(assessmentResults.assessmentId, vocabAssessment.id),
          eq(assessmentResults.studentId, student.id),
        ),
      )
      .limit(1);
    if (result) {
      const percent = vocabPercent(
        Number(result.score),
        Number(vocabAssessment.maxScore),
      );
      vocab = { percent };
      vocabCompare = compareWeeks(
        percent,
        await getPreviousVocabPercent(week.classId, week.date, student.id, db),
      );
    }
  }

  const dueAssignments = await db
    .select()
    .from(assignments)
    .where(
      and(
        eq(assignments.classId, week.classId),
        eq(assignments.dueDate, week.date),
        isNull(assignments.archivedAt),
        or(
          isNull(assignments.studentId),
          eq(assignments.studentId, student.id),
        ),
      ),
    );
  const statuses = dueAssignments.length
    ? await db
        .select()
        .from(assignmentStatus)
        .where(
          and(
            inArray(
              assignmentStatus.assignmentId,
              dueAssignments.map((a) => a.id),
            ),
            eq(assignmentStatus.studentId, student.id),
          ),
        )
    : [];
  const homeworkDone = dueAssignments.filter((a) =>
    statuses.some((s) => s.assignmentId === a.id && s.done),
  ).length;
  const homeworkTotal = dueAssignments.length;

  const assets = await db
    .select()
    .from(mediaAssets)
    .where(
      and(
        eq(mediaAssets.classWeekId, week.id),
        isNull(mediaAssets.archivedAt),
        or(
          isNull(mediaAssets.studentId),
          eq(mediaAssets.studentId, student.id),
        ),
      ),
    )
    .orderBy(asc(mediaAssets.createdAt));
  const overrides = await db
    .select()
    .from(reportMedia)
    .where(eq(reportMedia.feedbackDraftId, draftId));
  const overrideByAsset = new Map(
    overrides.map((o) => [o.mediaAssetId, o.included]),
  );
  const included = assets.filter(
    (asset) =>
      overrideByAsset.get(asset.id) ?? defaultIncluded(asset, student.id),
  );

  const correctionAssets = included.filter((a) => a.kind === "correction");
  const galleryAssets = included.filter((a) => a.kind !== "correction");

  const assignmentIds = [
    ...new Set(
      correctionAssets
        .map((a) => a.assignmentId)
        .filter((id): id is string => id !== null),
    ),
  ];
  const assignmentRows = assignmentIds.length
    ? await db
        .select({ id: assignments.id, title: assignments.title })
        .from(assignments)
        .where(inArray(assignments.id, assignmentIds))
    : [];
  const titleByAssignment = new Map(assignmentRows.map((a) => [a.id, a.title]));

  const signed = await createSignedUrls([
    ...correctionAssets.map((a) => a.keyDisplay),
    ...galleryAssets.flatMap((a) => [a.keyDisplay, a.keyThumb]),
  ]);

  const DEFAULT_WRITING_KEY = "__default__";
  const writingGroups = new Map<string, typeof correctionAssets>();
  for (const asset of correctionAssets) {
    const key = asset.assignmentId ?? DEFAULT_WRITING_KEY;
    const group = writingGroups.get(key);
    if (group) {
      group.push(asset);
    } else {
      writingGroups.set(key, [asset]);
    }
  }

  const writing = [...writingGroups.entries()]
    .map(([assignmentId, group]) => {
      const stages: Partial<
        Record<Stage, { url: string; width: number; height: number }>
      > = {};
      for (const asset of group) {
        const stage = asset.stage as Stage | null;
        const url = stage ? signed[asset.keyDisplay] : undefined;
        if (!stage || !url) continue;
        stages[stage] = { url, width: asset.width, height: asset.height };
      }
      const correctionNotes = group
        .filter((a) => a.stage === "marked")
        .flatMap((a) => (a.correctionNotes as string[] | null) ?? []);
      return {
        title:
          assignmentId === DEFAULT_WRITING_KEY
            ? "이번 주 글쓰기"
            : (titleByAssignment.get(assignmentId) ?? "이번 주 글쓰기"),
        defaultTab: pickDefaultTab(stages),
        stages,
        correctionNotes,
      };
    })
    .filter((w) => Object.keys(w.stages).length > 0);

  const gallery = galleryAssets
    .map((asset) => {
      const url = signed[asset.keyDisplay];
      const thumbUrl = signed[asset.keyThumb];
      if (!url || !thumbUrl) return null;
      return {
        kind: asset.kind as "worksheet" | "board" | "other",
        url,
        thumbUrl,
        caption: asset.caption,
      };
    })
    .filter((g): g is NonNullable<typeof g> => g !== null);

  const expiry = addDays(week.date, config.share.expiresInDays);

  return {
    header: {
      studentName: student.name,
      branchName: branch.name,
      className: cls.name,
      dateLabel: formatKoreanDate(parseDateOnly(week.date)),
    },
    kpis: {
      vocab: vocabKpi(vocab, vocabCompare),
      homework: homeworkKpi(homeworkDone, homeworkTotal),
    },
    lesson: week.topic
      ? { topic: week.topic, note: week.topicNote ?? "" }
      : null,
    notes: { strength: honorific.strength, improve: honorific.improve },
    comment: {
      teacherName: writer?.name ?? "",
      paragraphs: honorific.comment
        .split("\n")
        .map((p) => p.trim())
        .filter(Boolean),
    },
    writing,
    gallery,
    homeQuestion: week.homeQuestion
      ? {
          text: week.homeQuestion,
          guide: config.messageFormat.fixed.homeQuestionGuide,
        }
      : null,
    footer: {
      phone: branch.phone,
      expiryText: config.messageFormat.fixed.expiry.replace(
        "{날짜}",
        formatKoreanDate(expiry),
      ),
    },
  };
}

// 토큰으로만 접근: 학부모는 로그인 계정이 없어 scopeFor를 거치지 않는다
// scope-exempt: 토큰 해시 일치가 곧 접근 권한
export async function getWeeklyByToken(
  token: string,
  db: Db = defaultDb,
): Promise<WeeklyReportView | { expired: true } | { unavailable: true }> {
  const tokenHash = hashToken(token);
  const [link] = await db
    .select()
    .from(shareLinks)
    .where(eq(shareLinks.tokenHash, tokenHash))
    .limit(1);
  if (
    !link ||
    link.targetType !== "weekly" ||
    link.revokedAt !== null ||
    link.expiresAt < new Date()
  ) {
    return { expired: true };
  }

  let view: WeeklyReportView;
  try {
    view = await buildWeeklyView(db, link.targetId, { mode: "parent" });
  } catch {
    return { unavailable: true };
  }

  await db.insert(shareViews).values({ shareLinkId: link.id });
  return view;
}

export async function getWeeklyPreview(
  scope: Scope,
  draftId: string,
  db: Db = defaultDb,
): Promise<{ view: WeeklyReportView; approved: boolean }> {
  const { draft } = await loadDraftContext(scope, draftId, db);
  const view = await buildWeeklyView(db, draftId, { mode: "preview" });
  return { view, approved: draft.status === "approved" };
}

export type SentWeeklyReport = {
  shareLinkId: string;
  weekId: string;
  label: string;
  draftId: string;
  viewed: boolean;
};

// 학생 서랍 '보낸 리포트': 그 학생에게 발급된 주간 공유 링크 중 최근 것부터
export async function listSentWeeklyReports(
  scope: Scope,
  studentId: string,
  db: Db = defaultDb,
): Promise<SentWeeklyReport[]> {
  await assertStudent(scope, studentId, db);

  const links = await db
    .select()
    .from(shareLinks)
    .where(
      and(
        eq(shareLinks.studentId, studentId),
        eq(shareLinks.targetType, "weekly"),
      ),
    )
    .orderBy(desc(shareLinks.createdAt))
    .limit(8);
  if (links.length === 0) return [];

  const draftIds = links.map((l) => l.targetId);
  const drafts = await db
    .select()
    .from(feedbackDrafts)
    .where(inArray(feedbackDrafts.id, draftIds));
  const recordIdByDraftId = new Map(
    drafts.map((d) => [d.id, d.lessonRecordId]),
  );

  const recordIds = drafts.map((d) => d.lessonRecordId);
  const records = recordIds.length
    ? await db
        .select()
        .from(lessonRecords)
        .where(inArray(lessonRecords.id, recordIds))
    : [];
  const weekIdByRecordId = new Map(records.map((r) => [r.id, r.classWeekId]));

  const weekIds = records.map((r) => r.classWeekId);
  const weeks = weekIds.length
    ? await db.select().from(classWeeks).where(inArray(classWeeks.id, weekIds))
    : [];
  const weekById = new Map(weeks.map((w) => [w.id, w]));

  const linkIds = links.map((l) => l.id);
  const views = linkIds.length
    ? await db
        .select({ shareLinkId: shareViews.shareLinkId })
        .from(shareViews)
        .where(inArray(shareViews.shareLinkId, linkIds))
    : [];
  const viewedLinkIds = new Set(views.map((v) => v.shareLinkId));

  return links.map((link) => {
    const recordId = recordIdByDraftId.get(link.targetId);
    const weekId = recordId ? weekIdByRecordId.get(recordId) : undefined;
    const week = weekId ? weekById.get(weekId) : undefined;
    return {
      shareLinkId: link.id,
      weekId: weekId ?? "",
      label: week ? weekLabel(parseDateOnly(week.date)) : "",
      draftId: link.targetId,
      viewed: viewedLinkIds.has(link.id),
    };
  });
}
