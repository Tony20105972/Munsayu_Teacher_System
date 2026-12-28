// 관리자 보관함: 강사가 올린 사진, 승인한 주간 피드백, 보낸 리포트 링크를 한곳에서 본다 (읽기 전용).
// 본사는 전체, 지점장은 자기 지점. 사진은 강사별 또는 반별로 묶어 종류별 개수와 주별 개수를 센다
import {
  and,
  desc,
  eq,
  gte,
  inArray,
  isNull,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { todayInSeoul, toDateOnly } from "@/lib/date";
import { branchCondition } from "@/server/auth/scope";
import type { Scope } from "@/server/auth/types";
import { db as defaultDb } from "@/server/db/client";
import {
  classWeeks,
  classes,
  feedbackDrafts,
  lessonRecords,
  mediaAssets,
  shareLinks,
  shareViews,
  staff,
  staffClassAssignments,
  students,
} from "@/server/db/schema";

type Db = PgDatabase<PgQueryResultHKT>;

export const PHOTO_KINDS = [
  "correction",
  "worksheet",
  "board",
  "other",
] as const;
export type PhotoKind = (typeof PHOTO_KINDS)[number];

export type ArchiveFilter = {
  teacherId?: string;
  classId?: string;
  weeks: number; // 최근 몇 주 (0이면 전체)
};

const ROW_LIMIT = 2000; // 통계에 쓰는 사진 행 상한
const PHOTOS_PER_GROUP = 12; // 묶음마다 보여 줄 최근 사진
const SIGN_LIMIT = 300; // 한 화면에서 서명하는 사진 수 상한
const WEEK_AXIS_MAX = 12;

function sinceDate(weeks: number): string | null {
  if (weeks <= 0) return null;
  const d = todayInSeoul();
  d.setDate(d.getDate() - weeks * 7);
  return toDateOnly(d);
}

// 그 날짜가 속한 주의 월요일 (YYYY-MM-DD)
export function weekStart(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  const day = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - day);
  return d.toISOString().slice(0, 10);
}

function weekAxis(weeks: number, dates: string[]): string[] {
  const latest = weekStart(toDateOnly(todayInSeoul()));
  const count =
    weeks > 0
      ? Math.min(weeks, WEEK_AXIS_MAX)
      : Math.min(
          WEEK_AXIS_MAX,
          Math.max(1, new Set(dates.map(weekStart)).size),
        );
  const axis: string[] = [];
  const d = new Date(`${latest}T00:00:00Z`);
  for (let i = 0; i < count; i++) {
    axis.unshift(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() - 7);
  }
  return axis;
}

// 강사, 반 고르기 목록
export async function listArchiveOptions(scope: Scope, db: Db = defaultDb) {
  const [teachers, classRows] = await Promise.all([
    db
      .select({ id: staff.id, name: staff.name })
      .from(staff)
      // 이 지점 직원과, 다른 지점 소속이어도 이 지점 반을 맡은 강사 (ADR 0017)
      .where(
        or(
          branchCondition(scope, staff.branchId),
          inArray(
            staff.id,
            db
              .select({ id: staffClassAssignments.staffId })
              .from(staffClassAssignments)
              .innerJoin(classes, eq(classes.id, staffClassAssignments.classId))
              .where(branchCondition(scope, classes.branchId)),
          ),
        ),
      )
      .orderBy(staff.name),
    db
      .select({ id: classes.id, name: classes.name, active: classes.active })
      .from(classes)
      .where(branchCondition(scope, classes.branchId))
      .orderBy(desc(classes.active), classes.name),
  ]);
  return { teachers, classes: classRows };
}

export type PhotoGroup = {
  key: string;
  label: string;
  total: number;
  byKind: Record<PhotoKind, number>;
  weekly: number[]; // weekAxis 순서
  photos: {
    id: string;
    kind: PhotoKind;
    stage: string | null;
    date: string;
    studentName: string | null;
    className: string;
    teacherName: string | null;
    thumbKey: string;
    displayKey: string;
  }[];
};

export async function getPhotoArchive(
  scope: Scope,
  filter: ArchiveFilter & { group: "teacher" | "class"; kinds: PhotoKind[] },
  db: Db = defaultDb,
) {
  const since = sinceDate(filter.weeks);
  const uploader = alias(staff, "uploader");
  const conditions: SQL[] = [
    branchCondition(scope, mediaAssets.branchId),
    isNull(mediaAssets.archivedAt),
  ];
  if (since) conditions.push(gte(classWeeks.date, since));
  if (filter.teacherId)
    conditions.push(eq(mediaAssets.uploadedBy, filter.teacherId));
  if (filter.classId) conditions.push(eq(mediaAssets.classId, filter.classId));
  if (filter.kinds.length > 0 && filter.kinds.length < PHOTO_KINDS.length) {
    conditions.push(inArray(mediaAssets.kind, filter.kinds));
  }

  const rows = await db
    .select({
      id: mediaAssets.id,
      kind: mediaAssets.kind,
      stage: mediaAssets.stage,
      date: classWeeks.date,
      classId: classes.id,
      className: classes.name,
      studentName: students.name,
      teacherId: mediaAssets.uploadedBy,
      teacherName: uploader.name,
      thumbKey: mediaAssets.keyThumb,
      displayKey: mediaAssets.keyDisplay,
    })
    .from(mediaAssets)
    .innerJoin(classWeeks, eq(classWeeks.id, mediaAssets.classWeekId))
    .innerJoin(classes, eq(classes.id, mediaAssets.classId))
    .leftJoin(students, eq(students.id, mediaAssets.studentId))
    .leftJoin(uploader, eq(uploader.id, mediaAssets.uploadedBy))
    .where(and(...conditions))
    .orderBy(desc(classWeeks.date), desc(mediaAssets.createdAt))
    .limit(ROW_LIMIT);

  const axis = weekAxis(
    filter.weeks,
    rows.map((r) => r.date),
  );
  const axisIndex = new Map(axis.map((w, i) => [w, i]));
  const groups = new Map<string, PhotoGroup>();
  for (const r of rows) {
    const key =
      filter.group === "teacher" ? (r.teacherId ?? "none") : r.classId;
    const label =
      filter.group === "teacher"
        ? (r.teacherName ?? "삭제된 직원")
        : r.className;
    let g = groups.get(key);
    if (!g) {
      g = {
        key,
        label,
        total: 0,
        byKind: { correction: 0, worksheet: 0, board: 0, other: 0 },
        weekly: axis.map(() => 0),
        photos: [],
      };
      groups.set(key, g);
    }
    const kind = r.kind as PhotoKind;
    g.total++;
    g.byKind[kind]++;
    const wi = axisIndex.get(weekStart(r.date));
    if (wi !== undefined) g.weekly[wi]!++;
    if (g.photos.length < PHOTOS_PER_GROUP) {
      g.photos.push({
        id: r.id,
        kind,
        stage: r.stage,
        date: r.date,
        studentName: r.studentName,
        className: r.className,
        teacherName: r.teacherName,
        thumbKey: r.thumbKey,
        displayKey: r.displayKey,
      });
    }
  }

  const list = [...groups.values()].sort(
    (a, b) => b.total - a.total || a.label.localeCompare(b.label, "ko"),
  );
  const totals = { correction: 0, worksheet: 0, board: 0, other: 0 } as Record<
    PhotoKind,
    number
  >;
  for (const g of list) for (const k of PHOTO_KINDS) totals[k] += g.byKind[k];

  return {
    groups: list,
    axis,
    total: rows.length,
    totals,
    truncated: rows.length >= ROW_LIMIT,
  };
}

// 화면에 보여 줄 사진만 서명한다 (상한 SIGN_LIMIT)
export function keysToSign(groups: PhotoGroup[]): string[] {
  const keys: string[] = [];
  for (const g of groups) {
    for (const p of g.photos) {
      if (keys.length >= SIGN_LIMIT * 2) return keys;
      keys.push(p.thumbKey, p.displayKey);
    }
  }
  return keys;
}

// 승인된 주간 피드백 (학부모에게 나간 문장)
export async function getFeedbackArchive(
  scope: Scope,
  filter: ArchiveFilter,
  db: Db = defaultDb,
) {
  const since = sinceDate(filter.weeks);
  const writer = alias(staff, "writer");
  const conditions: SQL[] = [
    branchCondition(scope, classes.branchId),
    eq(feedbackDrafts.status, "approved"),
  ];
  if (since) conditions.push(gte(classWeeks.date, since));
  if (filter.teacherId)
    conditions.push(eq(feedbackDrafts.writtenBy, filter.teacherId));
  if (filter.classId) conditions.push(eq(classes.id, filter.classId));

  return db
    .select({
      id: feedbackDrafts.id,
      date: classWeeks.date,
      classId: classes.id,
      className: classes.name,
      studentName: students.name,
      teacherName: writer.name,
      approvedAt: feedbackDrafts.approvedAt,
      strength: feedbackDrafts.finalStrength,
      improve: feedbackDrafts.finalImprove,
      comment: feedbackDrafts.finalComment,
    })
    .from(feedbackDrafts)
    .innerJoin(
      lessonRecords,
      eq(lessonRecords.id, feedbackDrafts.lessonRecordId),
    )
    .innerJoin(classWeeks, eq(classWeeks.id, lessonRecords.classWeekId))
    .innerJoin(classes, eq(classes.id, classWeeks.classId))
    .innerJoin(students, eq(students.id, lessonRecords.studentId))
    .leftJoin(writer, eq(writer.id, feedbackDrafts.writtenBy))
    .where(and(...conditions))
    .orderBy(desc(classWeeks.date), classes.name, students.name)
    .limit(500);
}

// 보낸 리포트 링크와 열람 기록
export async function getReportArchive(
  scope: Scope,
  filter: ArchiveFilter,
  db: Db = defaultDb,
) {
  const since = sinceDate(filter.weeks);
  const creator = alias(staff, "creator");
  const views = db
    .select({
      shareLinkId: shareViews.shareLinkId,
      count: sql<number>`count(*)::int`.as("view_count"),
      last: sql<Date | null>`max(${shareViews.viewedAt})`.as("last_viewed"),
    })
    .from(shareViews)
    .groupBy(shareViews.shareLinkId)
    .as("views");

  const conditions: SQL[] = [branchCondition(scope, students.branchId)];
  if (since)
    conditions.push(
      gte(shareLinks.createdAt, new Date(`${since}T00:00:00+09:00`)),
    );
  if (filter.teacherId)
    conditions.push(eq(shareLinks.createdBy, filter.teacherId));
  if (filter.classId) conditions.push(eq(classes.id, filter.classId));

  const rows = await db
    .select({
      id: shareLinks.id,
      targetType: shareLinks.targetType,
      createdAt: shareLinks.createdAt,
      expiresAt: shareLinks.expiresAt,
      revokedAt: shareLinks.revokedAt,
      studentName: students.name,
      className: classes.name,
      weekDate: classWeeks.date,
      teacherName: creator.name,
      viewCount: views.count,
      lastViewedAt: views.last,
    })
    .from(shareLinks)
    .innerJoin(students, eq(students.id, shareLinks.studentId))
    .leftJoin(
      feedbackDrafts,
      and(
        eq(shareLinks.targetType, "weekly"),
        eq(feedbackDrafts.id, shareLinks.targetId),
      ),
    )
    .leftJoin(
      lessonRecords,
      eq(lessonRecords.id, feedbackDrafts.lessonRecordId),
    )
    .leftJoin(classWeeks, eq(classWeeks.id, lessonRecords.classWeekId))
    .leftJoin(classes, eq(classes.id, classWeeks.classId))
    .leftJoin(creator, eq(creator.id, shareLinks.createdBy))
    .leftJoin(views, eq(views.shareLinkId, shareLinks.id))
    .where(and(...conditions))
    .orderBy(desc(shareLinks.createdAt))
    .limit(500);
  const now = Date.now();
  return rows.map((r) => ({
    ...r,
    expired: !r.revokedAt && r.expiresAt.getTime() < now,
  }));
}
