import { describe, expect, it, beforeAll, afterAll } from "vitest";
import { createTestDb } from "@/server/db/test-db";
import {
  branches,
  classes,
  enrollments,
  staff,
  staffClassAssignments,
  students,
} from "@/server/db/schema";
import {
  assertCanWriteClass,
  assertClass,
  assertStudent,
  branchCondition,
  classCondition,
  scopeFor,
  studentCondition,
} from "./scope";
import type { Staff } from "./types";

describe("scope", () => {
  let db: Awaited<ReturnType<typeof createTestDb>>["db"];
  let close: () => Promise<void>;
  let branchA: string;
  let branchB: string;

  beforeAll(async () => {
    const testDb = await createTestDb();
    db = testDb.db;
    close = testDb.close;

    const inserted = await db
      .insert(branches)
      .values([{ name: "대치본원" }, { name: "분당" }])
      .returning({ id: branches.id });
    branchA = inserted[0]!.id;
    branchB = inserted[1]!.id;

    await db.insert(staff).values([
      { email: "hq@test.com", name: "본사", role: "hq_admin", branchId: null },
      {
        email: "branch-a@test.com",
        name: "대치본원 실장",
        role: "branch_manager",
        branchId: branchA,
      },
      {
        email: "teacher-a@test.com",
        name: "대치본원 강사",
        role: "teacher",
        branchId: branchA,
      },
      {
        email: "teacher-b@test.com",
        name: "분당 강사",
        role: "teacher",
        branchId: branchB,
      },
      {
        email: "teacher-c@test.com",
        name: "지점 미배정 강사",
        role: "teacher",
        branchId: null,
      },
    ]);
  });

  afterAll(async () => {
    await close();
  });

  function toStaff(row: typeof staff.$inferSelect): Staff {
    return {
      id: row.id,
      name: row.name,
      email: row.email,
      role: row.role,
      branchId: row.branchId,
      active: row.active,
    };
  }

  it("hq_admin은 all scope를 받는다", async () => {
    const hq = (await db.select().from(staff)).find(
      (r) => r.role === "hq_admin",
    )!;
    const scope = await scopeFor(toStaff(hq));
    expect(scope).toEqual({ kind: "all", staffId: hq.id });
  });

  it("branch_manager는 자기 지점 branch scope를 받는다", async () => {
    const manager = (await db.select().from(staff)).find(
      (r) => r.role === "branch_manager",
    )!;
    const scope = await scopeFor(toStaff(manager));
    expect(scope).toEqual({
      kind: "branch",
      staffId: manager.id,
      branchId: branchA,
    });
  });

  it("teacher는 자기 지점, 빈 classIds로 teacher scope를 받는다", async () => {
    const teacher = (await db.select().from(staff)).find(
      (r) => r.role === "teacher" && r.branchId === branchA,
    )!;
    const scope = await scopeFor(toStaff(teacher), db);
    expect(scope).toEqual({
      kind: "teacher",
      staffId: teacher.id,
      branchId: branchA,
      classIds: [],
    });
  });

  it("teacher는 지점 미배정이면 branchId null인 teacher scope를 받는다", async () => {
    const teacher = (await db.select().from(staff)).find(
      (r) => r.role === "teacher" && r.branchId === null,
    )!;
    const scope = await scopeFor(toStaff(teacher), db);
    expect(scope).toEqual({
      kind: "teacher",
      staffId: teacher.id,
      branchId: null,
      classIds: [],
    });
  });

  it("branchCondition: all scope는 모든 지점 행을 돌려준다", async () => {
    const scope = { kind: "all" as const, staffId: "x" };
    const rows = await db
      .select()
      .from(staff)
      .where(branchCondition(scope, staff.branchId));
    expect(rows.length).toBe(5);
  });

  it("branchCondition: 지점 미배정 teacher scope는 아무 행도 안 돌려준다", async () => {
    const scope = {
      kind: "teacher" as const,
      staffId: "x",
      branchId: null,
      classIds: [],
    };
    const rows = await db
      .select()
      .from(staff)
      .where(branchCondition(scope, staff.branchId));
    expect(rows.length).toBe(0);
  });

  it("branchCondition: branch scope는 자기 지점 행만 돌려준다", async () => {
    const scope = {
      kind: "branch" as const,
      staffId: "x",
      branchId: branchA,
    };
    const rows = await db
      .select()
      .from(staff)
      .where(branchCondition(scope, staff.branchId));
    expect(rows.every((r) => r.branchId === branchA)).toBe(true);
    expect(rows.length).toBe(2);
  });

  it("classCondition: teacher scope에서 classIds가 비면 아무 행도 안 돌려준다", async () => {
    const scope = {
      kind: "teacher" as const,
      staffId: "x",
      branchId: branchA,
      classIds: [],
    };
    const rows = await db
      .select()
      .from(staff)
      .where(classCondition(scope, staff.id));
    expect(rows.length).toBe(0);
  });

  it("classCondition: teacher scope에서 classIds가 있으면 그 id만 돌려준다", async () => {
    const teacher = (await db.select().from(staff)).find(
      (r) => r.role === "teacher" && r.branchId === branchA,
    )!;
    const scope = {
      kind: "teacher" as const,
      staffId: "x",
      branchId: branchA,
      classIds: [teacher.id],
    };
    const rows = await db
      .select()
      .from(staff)
      .where(classCondition(scope, staff.id));
    expect(rows.map((r) => r.id)).toEqual([teacher.id]);
  });
});

describe("scope (반, 학생)", () => {
  let db: Awaited<ReturnType<typeof createTestDb>>["db"];
  let close: () => Promise<void>;
  let branchA: string;
  let branchB: string;
  let teacherA: Staff;
  let managerA: Staff;
  let hq: Staff;
  let classA1: string; // teacherA 담당
  let classA2: string; // 같은 지점, teacherA 비담당
  let classB1: string;
  let studentCurrent: string; // classA1에 현재 수강 중
  let studentMoved: string; // classA1에서 classA2로 옮김 (teacherA에게 안 보여야 함)
  let studentBranchB: string;

  beforeAll(async () => {
    const testDb = await createTestDb();
    db = testDb.db;
    close = testDb.close;

    const insertedBranches = await db
      .insert(branches)
      .values([{ name: "대치본원" }, { name: "분당" }])
      .returning({ id: branches.id });
    branchA = insertedBranches[0]!.id;
    branchB = insertedBranches[1]!.id;

    const insertedStaff = await db
      .insert(staff)
      .values([
        {
          email: "hq2@test.com",
          name: "본사",
          role: "hq_admin",
          branchId: null,
        },
        {
          email: "branch-a2@test.com",
          name: "대치본원 실장",
          role: "branch_manager",
          branchId: branchA,
        },
        {
          email: "teacher-a2@test.com",
          name: "대치본원 강사",
          role: "teacher",
          branchId: branchA,
        },
      ])
      .returning();
    hq = toStaff(insertedStaff[0]!);
    managerA = toStaff(insertedStaff[1]!);
    teacherA = toStaff(insertedStaff[2]!);

    const insertedClasses = await db
      .insert(classes)
      .values([
        {
          branchId: branchA,
          name: "예비6 논리반 토 10:00",
          grade: "예비6",
          weekday: 6,
          track: "논리반",
        },
        {
          branchId: branchA,
          name: "예비6 독해반 토 10:00",
          grade: "예비6",
          weekday: 6,
          track: "독해반",
        },
        {
          branchId: branchB,
          name: "예비6 논리반 일 10:00",
          grade: "예비6",
          weekday: 0,
          track: "논리반",
        },
      ])
      .returning({ id: classes.id });
    classA1 = insertedClasses[0]!.id;
    classA2 = insertedClasses[1]!.id;
    classB1 = insertedClasses[2]!.id;

    await db.insert(staffClassAssignments).values([
      { staffId: teacherA.id, classId: classA1 },
      { staffId: managerA.id, classId: classA2 },
    ]);

    const insertedStudents = await db
      .insert(students)
      .values([
        {
          branchId: branchA,
          name: "김민준",
          givenName: "민준",
          grade: "예비6",
        },
        {
          branchId: branchA,
          name: "이서연",
          givenName: "서연",
          grade: "예비6",
        },
        {
          branchId: branchB,
          name: "박도윤",
          givenName: "도윤",
          grade: "예비6",
        },
      ])
      .returning({ id: students.id });
    studentCurrent = insertedStudents[0]!.id;
    studentMoved = insertedStudents[1]!.id;
    studentBranchB = insertedStudents[2]!.id;

    await db.insert(enrollments).values([
      {
        studentId: studentCurrent,
        classId: classA1,
        startDate: "2026-01-01",
      },
      {
        studentId: studentMoved,
        classId: classA1,
        startDate: "2026-01-01",
        endDate: "2026-06-01",
      },
      {
        studentId: studentMoved,
        classId: classA2,
        startDate: "2026-06-02",
      },
      {
        studentId: studentBranchB,
        classId: classB1,
        startDate: "2026-01-01",
      },
    ]);
  });

  afterAll(async () => {
    await close();
  });

  function toStaff(row: typeof staff.$inferSelect): Staff {
    return {
      id: row.id,
      name: row.name,
      email: row.email,
      role: row.role,
      branchId: row.branchId,
      active: row.active,
    };
  }

  it("scopeFor: teacher는 활성 담당 반의 classIds를 받는다", async () => {
    const scope = await scopeFor(teacherA, db);
    expect(scope).toEqual({
      kind: "teacher",
      staffId: teacherA.id,
      branchId: branchA,
      classIds: [classA1],
    });
  });

  it("classCondition: branch scope는 같은 지점 반만 돌려준다", async () => {
    const scope = {
      kind: "branch" as const,
      staffId: managerA.id,
      branchId: branchA,
    };
    const rows = await db
      .select()
      .from(classes)
      .where(classCondition(scope, classes.id, db));
    expect(rows.map((r) => r.id).sort()).toEqual([classA1, classA2].sort());
  });

  it("studentCondition: teacher scope는 담당 반에 현재 수강 중인 학생만 돌려준다", async () => {
    const scope = await scopeFor(teacherA, db);
    const rows = await db
      .select()
      .from(students)
      .where(studentCondition(scope, students.id, db));
    expect(rows.map((r) => r.id)).toEqual([studentCurrent]);
  });

  it("studentCondition: 반을 옮긴 학생은 예전 반 강사에게 안 보인다", async () => {
    const scope = await scopeFor(teacherA, db);
    const rows = await db
      .select()
      .from(students)
      .where(studentCondition(scope, students.id, db));
    expect(rows.map((r) => r.id)).not.toContain(studentMoved);
  });

  it("studentCondition: branch scope는 같은 지점 학생만 돌려준다", async () => {
    const scope = {
      kind: "branch" as const,
      staffId: managerA.id,
      branchId: branchA,
    };
    const rows = await db
      .select()
      .from(students)
      .where(studentCondition(scope, students.id, db));
    expect(rows.map((r) => r.id).sort()).toEqual(
      [studentCurrent, studentMoved].sort(),
    );
  });

  it("assertClass: hq는 어떤 반이든 통과한다", async () => {
    const scope = await scopeFor(hq, db);
    await expect(assertClass(scope, classB1, db)).resolves.toBeUndefined();
  });

  it("assertClass: branch는 다른 지점 반에서 notFound", async () => {
    const scope = {
      kind: "branch" as const,
      staffId: managerA.id,
      branchId: branchA,
    };
    await expect(assertClass(scope, classB1, db)).rejects.toThrow();
  });

  it("assertClass: teacher는 비담당 반에서 notFound", async () => {
    const scope = await scopeFor(teacherA, db);
    await expect(assertClass(scope, classA2, db)).rejects.toThrow();
    await expect(assertClass(scope, classA1, db)).resolves.toBeUndefined();
  });

  it("assertStudent: teacher는 반을 옮긴 학생에서 notFound", async () => {
    const scope = await scopeFor(teacherA, db);
    await expect(assertStudent(scope, studentMoved, db)).rejects.toThrow();
    await expect(
      assertStudent(scope, studentCurrent, db),
    ).resolves.toBeUndefined();
  });

  it("assertStudent: branch는 다른 지점 학생에서 notFound", async () => {
    const scope = {
      kind: "branch" as const,
      staffId: managerA.id,
      branchId: branchA,
    };
    await expect(assertStudent(scope, studentBranchB, db)).rejects.toThrow();
  });

  it("assertCanWriteClass: 담당으로 지정된 지점장은 통과한다", async () => {
    const scope = {
      kind: "branch" as const,
      staffId: managerA.id,
      branchId: branchA,
    };
    await expect(
      assertCanWriteClass(scope, classA2, db),
    ).resolves.toBeUndefined();
  });

  it("assertCanWriteClass: 지점장이 담당 아닌 자기 지점 반에 쓰면 notFound", async () => {
    const scope = {
      kind: "branch" as const,
      staffId: managerA.id,
      branchId: branchA,
    };
    await expect(assertCanWriteClass(scope, classA1, db)).rejects.toThrow();
  });

  it("assertCanWriteClass: 본사도 담당 아니면 notFound", async () => {
    const scope = await scopeFor(hq, db);
    await expect(assertCanWriteClass(scope, classA1, db)).rejects.toThrow();
  });

  it("assertCanWriteClass: 담당 강사는 통과한다", async () => {
    const scope = await scopeFor(teacherA, db);
    await expect(
      assertCanWriteClass(scope, classA1, db),
    ).resolves.toBeUndefined();
    await expect(assertCanWriteClass(scope, classA2, db)).rejects.toThrow();
  });
});
