import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import { createTestDb } from "@/server/db/test-db";
import { todayInSeoul, toDateOnly } from "@/lib/date";
import {
  branches,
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
import type { Scope } from "@/server/auth/types";
import {
  getFeedbackArchive,
  getPhotoArchive,
  getReportArchive,
  listArchiveOptions,
  weekStart,
} from "./queries";

type Db = Awaited<ReturnType<typeof createTestDb>>["db"];

const today = toDateOnly(todayInSeoul());

async function setup() {
  const { db } = await createTestDb();
  const [a, b] = await db
    .insert(branches)
    .values([{ name: "대치본원" }, { name: "분당" }])
    .returning();
  const [t1, t2, t3, mgr] = await db
    .insert(staff)
    .values([
      {
        email: "t1@test.com",
        name: "강사가",
        role: "teacher",
        branchId: a!.id,
      },
      {
        email: "t2@test.com",
        name: "강사나",
        role: "teacher",
        branchId: a!.id,
      },
      {
        email: "t3@test.com",
        name: "분당강사",
        role: "teacher",
        branchId: b!.id,
      },
      {
        email: "m@test.com",
        name: "실장",
        role: "branch_manager",
        branchId: a!.id,
      },
    ])
    .returning();
  const [c1, c2, c3] = await db
    .insert(classes)
    .values([
      {
        branchId: a!.id,
        name: "중1A",
        grade: "중1",
        weekday: 1,
        track: "독해반",
      },
      {
        branchId: a!.id,
        name: "중2B",
        grade: "중2",
        weekday: 2,
        track: "독해반",
      },
      {
        branchId: b!.id,
        name: "분당반",
        grade: "중1",
        weekday: 3,
        track: "독해반",
      },
    ])
    .returning();
  const [s1, s2] = await db
    .insert(students)
    .values([
      { branchId: a!.id, name: "김가나", givenName: "가나", grade: "중1" },
      { branchId: b!.id, name: "이다라", givenName: "다라", grade: "중1" },
    ])
    .returning();
  const [w1, w2, w3] = await db
    .insert(classWeeks)
    .values([
      { classId: c1!.id, date: today },
      { classId: c2!.id, date: today },
      { classId: c3!.id, date: today },
    ])
    .returning();

  const photo = (
    branchId: string,
    classId: string,
    classWeekId: string,
    uploadedBy: string,
    kind: string,
    n: number,
  ) => ({
    branchId,
    classId,
    classWeekId,
    uploadedBy,
    kind,
    stage: kind === "correction" ? "marked" : null,
    keyOriginal: `o${n}`,
    keyDisplay: `d${n}`,
    keyThumb: `t${n}`,
    width: 1,
    height: 1,
    bytes: 1,
  });
  await db
    .insert(mediaAssets)
    .values([
      photo(a!.id, c1!.id, w1!.id, t1!.id, "correction", 1),
      photo(a!.id, c1!.id, w1!.id, t1!.id, "correction", 2),
      photo(a!.id, c1!.id, w1!.id, t1!.id, "worksheet", 3),
      photo(a!.id, c2!.id, w2!.id, t2!.id, "board", 4),
      photo(b!.id, c3!.id, w3!.id, t3!.id, "correction", 5),
    ]);

  const [r1] = await db
    .insert(lessonRecords)
    .values({ classWeekId: w1!.id, studentId: s1!.id })
    .returning();
  const [d1] = await db
    .insert(feedbackDrafts)
    .values({
      lessonRecordId: r1!.id,
      status: "approved",
      finalComment: "이번 주 글이 좋아졌습니다.",
      writtenBy: t1!.id,
      approvedAt: new Date(),
    })
    .returning();
  const [r2] = await db
    .insert(lessonRecords)
    .values({ classWeekId: w3!.id, studentId: s2!.id })
    .returning();
  await db
    .insert(feedbackDrafts)
    .values({ lessonRecordId: r2!.id, status: "draft", writtenBy: t3!.id });
  const [link] = await db
    .insert(shareLinks)
    .values({
      targetType: "weekly",
      targetId: d1!.id,
      studentId: s1!.id,
      tokenHash: "h1",
      expiresAt: new Date(Date.now() + 86400000),
      createdBy: t1!.id,
    })
    .returning();
  await db
    .insert(shareViews)
    .values([{ shareLinkId: link!.id }, { shareLinkId: link!.id }]);

  return {
    db,
    hq: { kind: "all", staffId: mgr!.id } as Scope,
    manager: { kind: "branch", staffId: mgr!.id, branchId: a!.id } as Scope,
    ids: { t1: t1!.id, c1: c1!.id, c2: c2!.id },
  };
}

describe("관리자 보관함", () => {
  let f: Awaited<ReturnType<typeof setup>>;
  let db: Db;
  beforeAll(async () => {
    f = await setup();
    db = f.db;
  });

  it("지점장은 자기 지점 사진만, 강사별로 묶어 종류별로 센다", async () => {
    const r = await getPhotoArchive(
      f.manager,
      { weeks: 4, group: "teacher", kinds: [] },
      db,
    );
    expect(r.total).toBe(4);
    expect(r.groups.map((g) => g.label)).toEqual(["강사가", "강사나"]);
    expect(r.groups[0]!.byKind).toEqual({
      correction: 2,
      worksheet: 1,
      board: 0,
      other: 0,
    });
    expect(r.groups[0]!.weekly.at(-1)).toBe(3);
    expect(r.totals.board).toBe(1);
  });

  it("반별로 묶고, 종류와 반으로 거른다", async () => {
    const byClass = await getPhotoArchive(
      f.hq,
      { weeks: 0, group: "class", kinds: [] },
      db,
    );
    expect(byClass.groups.map((g) => g.label).sort()).toEqual([
      "분당반",
      "중1A",
      "중2B",
    ]);
    const onlyCorrection = await getPhotoArchive(
      f.hq,
      { weeks: 0, group: "class", kinds: ["correction"], classId: f.ids.c1 },
      db,
    );
    expect(onlyCorrection.total).toBe(2);
  });

  it("주간 피드백은 승인된 것만, 지점 안에서", async () => {
    const rows = await getFeedbackArchive(f.manager, { weeks: 4 }, db);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      className: "중1A",
      teacherName: "강사가",
      studentName: "김가나",
    });
    expect(await getFeedbackArchive(f.hq, { weeks: 4 }, db)).toHaveLength(1);
  });

  it("보낸 리포트는 반, 보낸 강사, 열람 횟수와 함께", async () => {
    const rows = await getReportArchive(f.manager, { weeks: 4 }, db);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      className: "중1A",
      teacherName: "강사가",
      viewCount: 2,
    });
    const filtered = await getReportArchive(
      f.manager,
      { weeks: 4, classId: f.ids.c2 },
      db,
    );
    expect(filtered).toHaveLength(0);
  });

  it("고르기 목록은 지점 안의 직원과 반", async () => {
    const o = await listArchiveOptions(f.manager, db);
    expect(o.classes.map((c) => c.name).sort()).toEqual(["중1A", "중2B"]);
    expect(o.teachers.map((t) => t.name)).not.toContain("분당강사");
  });

  it("이 지점 반을 맡은 다른 지점 강사도 고를 수 있다", async () => {
    const [other] = await db
      .select({ id: staff.id })
      .from(staff)
      .where(eq(staff.email, "t3@test.com"));
    await db
      .insert(staffClassAssignments)
      .values({ staffId: other!.id, classId: f.ids.c2 });
    const o = await listArchiveOptions(f.manager, db);
    expect(o.teachers.map((t) => t.name)).toContain("분당강사");
  });

  it("주의 시작은 월요일", () => {
    expect(weekStart("2026-12-23")).toBe("2026-12-21");
    expect(weekStart("2026-12-21")).toBe("2026-12-21");
    expect(weekStart("2026-12-27")).toBe("2026-12-21");
  });
});
