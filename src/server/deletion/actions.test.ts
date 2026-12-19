import { beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";
import { createTestDb } from "@/server/db/test-db";
import {
  auditLogs,
  branches,
  classWeeks,
  classes,
  enrollments,
  feedbackDrafts,
  lessonRecords,
  mediaAssets,
  staff,
  staffClassAssignments,
  students,
} from "@/server/db/schema";
import { listStudents } from "@/server/roster/queries";
import type { Scope } from "@/server/auth/types";
import {
  deleteClasses,
  deletePhotos,
  deleteStaff,
  deleteStudents,
  hideClasses,
  hideStudents,
  restoreClasses,
  restoreStudents,
  type DeleteDeps,
} from "./actions";
import { listHiddenClasses } from "./queries";

type Db = Awaited<ReturnType<typeof createTestDb>>["db"];

async function setup() {
  const { db } = await createTestDb();
  const [a, b] = await db
    .insert(branches)
    .values([{ name: "대치본원" }, { name: "분당" }])
    .returning({ id: branches.id });
  const people = await db
    .insert(staff)
    .values([
      { email: "hq@test.com", name: "본사", role: "hq_admin" },
      {
        email: "m@test.com",
        name: "실장",
        role: "branch_manager",
        branchId: a!.id,
      },
      { email: "t1@test.com", name: "강사1", role: "teacher", branchId: a!.id },
      { email: "t2@test.com", name: "강사2", role: "teacher", branchId: a!.id },
      {
        email: "t3@test.com",
        name: "분당강사",
        role: "teacher",
        branchId: b!.id,
      },
    ])
    .returning({ id: staff.id, email: staff.email });
  const id = (e: string) => people.find((p) => p.email === e)!.id;
  const [c1, c2] = await db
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
        name: "중1B",
        grade: "중1",
        weekday: 2,
        track: "독해반",
      },
    ])
    .returning({ id: classes.id });
  await db.insert(staffClassAssignments).values([
    { staffId: id("t1@test.com"), classId: c1!.id },
    { staffId: id("t2@test.com"), classId: c2!.id },
  ]);
  const [s1, s2] = await db
    .insert(students)
    .values([
      { branchId: a!.id, name: "가나다", givenName: "나다", grade: "중1" },
      { branchId: a!.id, name: "라마바", givenName: "마바", grade: "중1" },
    ])
    .returning({ id: students.id });
  await db.insert(enrollments).values([
    { studentId: s1!.id, classId: c1!.id, startDate: "2026-12-01" },
    { studentId: s2!.id, classId: c1!.id, startDate: "2026-12-01" },
    { studentId: s2!.id, classId: c2!.id, startDate: "2026-12-01" },
  ]);
  const [w1] = await db
    .insert(classWeeks)
    .values({ classId: c1!.id, date: "2026-12-07" })
    .returning({ id: classWeeks.id });
  const [r1] = await db
    .insert(lessonRecords)
    .values({
      classWeekId: w1!.id,
      studentId: s1!.id,
      updatedBy: id("t1@test.com"),
    })
    .returning({ id: lessonRecords.id });
  await db
    .insert(feedbackDrafts)
    .values({ lessonRecordId: r1!.id, writtenBy: id("t1@test.com") });
  const [p1] = await db
    .insert(mediaAssets)
    .values({
      branchId: a!.id,
      classId: c1!.id,
      classWeekId: w1!.id,
      studentId: s1!.id,
      kind: "other",
      keyOriginal: "k/o1",
      keyDisplay: "k/d1",
      keyThumb: "k/t1",
      width: 1,
      height: 1,
      bytes: 1,
      uploadedBy: id("t1@test.com"),
    })
    .returning({ id: mediaAssets.id });

  const scopes = {
    hq: { kind: "all", staffId: id("hq@test.com") } as Scope,
    manager: {
      kind: "branch",
      staffId: id("m@test.com"),
      branchId: a!.id,
    } as Scope,
    t1: {
      kind: "teacher",
      staffId: id("t1@test.com"),
      branchId: a!.id,
      classIds: [c1!.id],
    } as Scope,
    t2: {
      kind: "teacher",
      staffId: id("t2@test.com"),
      branchId: a!.id,
      classIds: [c2!.id],
    } as Scope,
  };
  return {
    db,
    scopes,
    id,
    c1: c1!.id,
    c2: c2!.id,
    s1: s1!.id,
    s2: s2!.id,
    w1: w1!.id,
    r1: r1!.id,
    p1: p1!.id,
  };
}

function fakeDeps() {
  return {
    removeFiles: vi.fn(async () => {}),
    deleteLogins: vi.fn(async () => 0),
  } satisfies DeleteDeps;
}

const count = async (db: Db, table: PgTable) =>
  (await db.select().from(table)).length;

describe("숨기기와 완전 삭제", () => {
  let f: Awaited<ReturnType<typeof setup>>;
  beforeEach(async () => {
    f = await setup();
  });

  it("강사는 담당 반 학생을 숨기고 복구한다. 숨긴 학생은 기본 목록에서 빠진다", async () => {
    await hideStudents(f.scopes.t1, [f.s1], f.db);
    const visible = await listStudents(f.scopes.t1, { classId: f.c1 }, f.db);
    expect(visible.map((s) => s.id)).not.toContain(f.s1);
    const hidden = await listStudents(
      f.scopes.t1,
      { classId: f.c1, hidden: true },
      f.db,
    );
    expect(hidden.map((s) => s.id)).toEqual([f.s1]);
    await restoreStudents(f.scopes.t1, [f.s1], f.db);
    const again = await listStudents(f.scopes.t1, { classId: f.c1 }, f.db);
    expect(again.map((s) => s.id)).toContain(f.s1);
  });

  it("다른 강사 반에도 다니는 학생은 강사가 지우지 못한다", async () => {
    await expect(
      deleteStudents(f.scopes.t1, [f.s2], f.db, fakeDeps()),
    ).rejects.toThrow("다른 강사의 반");
    expect(await count(f.db, students)).toBe(2);
  });

  it("학생 완전 삭제는 수업 기록, 피드백, 사진 행과 파일을 함께 지운다", async () => {
    const deps = fakeDeps();
    await deleteStudents(f.scopes.t1, [f.s1], f.db, deps);
    expect(await count(f.db, lessonRecords)).toBe(0);
    expect(await count(f.db, feedbackDrafts)).toBe(0);
    expect(await count(f.db, mediaAssets)).toBe(0);
    expect(deps.removeFiles).toHaveBeenCalledWith(
      expect.arrayContaining(["k/o1", "k/d1", "k/t1"]),
    );
    const logs = await f.db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.action, "student.delete"));
    expect(logs).toHaveLength(1);
  });

  it("담당이 아닌 반은 강사가 숨기거나 지우지 못한다", async () => {
    await expect(hideClasses(f.scopes.t2, [f.c1], f.db)).rejects.toThrow();
    await expect(
      deleteClasses(f.scopes.t2, [f.c1], f.db, fakeDeps()),
    ).rejects.toThrow();
    expect(await count(f.db, classes)).toBe(2);
  });

  it("강사는 담당 반을 숨기고 숨긴 반 목록에서 복구한다", async () => {
    await hideClasses(f.scopes.t1, [f.c1], f.db);
    expect(
      (await listHiddenClasses(f.scopes.t1, f.db)).map((c) => c.id),
    ).toEqual([f.c1]);
    expect(await listHiddenClasses(f.scopes.t2, f.db)).toEqual([]);
    await restoreClasses(f.scopes.t1, [f.c1], f.db);
    expect(await listHiddenClasses(f.scopes.t1, f.db)).toEqual([]);
  });

  it("반 완전 삭제는 주차, 기록, 사진, 수강을 지우고 학생은 남긴다", async () => {
    const deps = fakeDeps();
    await deleteClasses(f.scopes.t1, [f.c1], f.db, deps);
    expect(await count(f.db, classWeeks)).toBe(0);
    expect(await count(f.db, mediaAssets)).toBe(0);
    expect(await count(f.db, students)).toBe(2);
    const left = await f.db.select().from(enrollments);
    expect(left.map((e) => e.classId)).toEqual([f.c2]);
    expect(deps.removeFiles).toHaveBeenCalled();
  });

  it("사진은 그 반 담당만 지운다", async () => {
    await expect(
      deletePhotos(f.scopes.t2, [f.p1], f.db, fakeDeps()),
    ).rejects.toThrow();
    await deletePhotos(f.scopes.t1, [f.p1], f.db, fakeDeps());
    expect(await count(f.db, mediaAssets)).toBe(0);
  });

  it("직원을 지우면 쓴 기록은 남고 작성자만 비워진다. 로그인 계정도 지운다", async () => {
    const deps = fakeDeps();
    await deleteStaff(f.scopes.hq, [f.id("t1@test.com")], f.db, deps);
    const [record] = await f.db.select().from(lessonRecords);
    expect(record!.updatedBy).toBeNull();
    const [draft] = await f.db.select().from(feedbackDrafts);
    expect(draft!.writtenBy).toBeNull();
    const [photo] = await f.db.select().from(mediaAssets);
    expect(photo!.uploadedBy).toBeNull();
    expect(deps.deleteLogins).toHaveBeenCalledWith([
      { authUserId: null, email: "t1@test.com" },
    ]);
  });

  it("지점장은 자기 지점 강사만, 누구도 자기 자신은 못 지운다", async () => {
    await expect(
      deleteStaff(f.scopes.manager, [f.id("t3@test.com")], f.db, fakeDeps()),
    ).rejects.toThrow();
    await expect(
      deleteStaff(f.scopes.manager, [f.id("hq@test.com")], f.db, fakeDeps()),
    ).rejects.toThrow();
    await expect(
      deleteStaff(f.scopes.hq, [f.id("hq@test.com")], f.db, fakeDeps()),
    ).rejects.toThrow("자기 자신");
    await expect(
      deleteStaff(f.scopes.t1, [f.id("t2@test.com")], f.db, fakeDeps()),
    ).rejects.toThrow();
    await deleteStaff(
      f.scopes.manager,
      [f.id("t2@test.com")],
      f.db,
      fakeDeps(),
    );
    expect(await count(f.db, staff)).toBe(4);
  });

  it("선택이 없으면 막는다", async () => {
    await expect(hideStudents(f.scopes.hq, [], f.db)).rejects.toThrow(
      "먼저 항목을 선택",
    );
  });
});
