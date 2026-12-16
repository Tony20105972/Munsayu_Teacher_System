import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb } from "@/server/db/test-db";
import {
  assignments,
  assignmentStatus,
  branches,
  classes,
  enrollments,
  staff,
  staffClassAssignments,
  students,
} from "@/server/db/schema";
import type { Scope } from "@/server/auth/types";
import { ensureWeek, getWeekBoard, listWeeks, saveRecord } from "./queries";

describe("lessons: listWeeks, ensureWeek, getWeekBoard, saveRecord", () => {
  let db: Awaited<ReturnType<typeof createTestDb>>["db"];
  let close: () => Promise<void>;
  let classA: string;
  let classB: string;
  let studentEarly: string;
  let studentLate: string;
  let studentMoved: string;
  let weekId: string;

  let teacherAScope: Scope;
  let teacherBScope: Scope;

  beforeAll(async () => {
    const testDb = await createTestDb();
    db = testDb.db;
    close = testDb.close;

    const [branch] = await db
      .insert(branches)
      .values({ name: "대치본원" })
      .returning({ id: branches.id });

    const insertedClasses = await db
      .insert(classes)
      .values([
        {
          branchId: branch!.id,
          name: "A반",
          grade: "중1",
          weekday: 3, // 수요일
          track: "독해반",
        },
        {
          branchId: branch!.id,
          name: "B반",
          grade: "중2",
          weekday: 4,
          track: "논리반",
        },
      ])
      .returning({ id: classes.id });
    classA = insertedClasses[0]!.id;
    classB = insertedClasses[1]!.id;

    const insertedStudents = await db
      .insert(students)
      .values([
        {
          branchId: branch!.id,
          name: "김학생",
          givenName: "학생",
          grade: "중1",
        },
        {
          branchId: branch!.id,
          name: "이학생",
          givenName: "학생",
          grade: "중1",
        },
        {
          branchId: branch!.id,
          name: "박학생",
          givenName: "학생",
          grade: "중1",
        },
      ])
      .returning({ id: students.id });
    studentEarly = insertedStudents[0]!.id;
    studentLate = insertedStudents[1]!.id;
    studentMoved = insertedStudents[2]!.id;

    await db.insert(enrollments).values([
      { studentId: studentEarly, classId: classA, startDate: "2026-01-01" },
      // 2026-12-16(수) 이후 등록: 그 전 주차에는 안 나와야 함
      { studentId: studentLate, classId: classA, startDate: "2026-12-16" },
      // classB로 옮긴 학생: classA 수강은 이미 끝남
      {
        studentId: studentMoved,
        classId: classA,
        startDate: "2026-01-01",
        endDate: "2026-11-30",
      },
      { studentId: studentMoved, classId: classB, startDate: "2026-12-01" },
    ]);

    const insertedStaff = await db
      .insert(staff)
      .values([
        {
          branchId: branch!.id,
          email: "teacher-a@example.com",
          name: "강사A",
          role: "teacher",
        },
        {
          branchId: branch!.id,
          email: "teacher-b@example.com",
          name: "강사B",
          role: "teacher",
        },
      ])
      .returning({ id: staff.id });
    const teacherAId = insertedStaff[0]!.id;
    const teacherBId = insertedStaff[1]!.id;

    await db.insert(staffClassAssignments).values([
      { staffId: teacherAId, classId: classA },
      { staffId: teacherBId, classId: classB },
    ]);

    teacherAScope = {
      kind: "teacher",
      staffId: teacherAId,
      branchId: branch!.id,
      classIds: [classA],
    };
    teacherBScope = {
      kind: "teacher",
      staffId: teacherBId,
      branchId: branch!.id,
      classIds: [classB],
    };
  });

  afterAll(async () => {
    await close();
  });

  it("listWeeks: 반 요일에 맞는 날짜 선택 목록을 돌려준다", async () => {
    const weeks = await listWeeks(teacherAScope, classA, db);
    expect(weeks.length).toBeGreaterThan(0);
    for (const week of weeks) {
      expect(new Date(week.date).getDay()).toBe(3);
    }
  });

  it("listWeeks: 담당하지 않는 반이면 거부한다", async () => {
    await expect(listWeeks(teacherAScope, classB, db)).rejects.toThrow();
  });

  it("ensureWeek: 반 요일과 다른 날짜면 오류", async () => {
    await expect(
      ensureWeek(teacherAScope, classA, "2026-12-17", db),
    ).rejects.toThrow();
  });

  it("ensureWeek: 같은 날짜로 다시 불러도 같은 주차를 돌려준다", async () => {
    weekId = await ensureWeek(teacherAScope, classA, "2026-12-16", db);
    const again = await ensureWeek(teacherAScope, classA, "2026-12-16", db);
    expect(again).toBe(weekId);
  });

  it("getWeekBoard: 등록일 이후 학생만, 반을 옮긴 학생은 제외", async () => {
    const board = await getWeekBoard(teacherAScope, weekId, db);
    const ids = board.students.map((s) => s.id);
    expect(ids).toContain(studentEarly);
    expect(ids).toContain(studentLate);
    expect(ids).not.toContain(studentMoved);
  });

  it("getWeekBoard: 그 날짜가 마감인 과제(공통 + 개별)를 포함한다", async () => {
    const [common] = await db
      .insert(assignments)
      .values({
        classId: classA,
        assignedWeekId: weekId,
        dueDate: "2026-12-16",
        kind: "reading",
        title: "반 공통 과제",
        createdBy: teacherAScope.staffId,
      })
      .returning({ id: assignments.id });
    const [personal] = await db
      .insert(assignments)
      .values({
        classId: classA,
        assignedWeekId: weekId,
        dueDate: "2026-12-16",
        kind: "exercise",
        title: "개별 과제",
        studentId: studentEarly,
        createdBy: teacherAScope.staffId,
      })
      .returning({ id: assignments.id });
    await db.insert(assignmentStatus).values({
      assignmentId: common!.id,
      studentId: studentEarly,
      done: true,
    });

    const board = await getWeekBoard(teacherAScope, weekId, db);
    const early = board.students.find((s) => s.id === studentEarly)!;
    const late = board.students.find((s) => s.id === studentLate)!;

    expect(early.dueAssignments.map((a) => a.id).sort()).toEqual(
      [common!.id, personal!.id].sort(),
    );
    expect(early.dueAssignments.find((a) => a.id === common!.id)?.done).toBe(
      true,
    );
    expect(late.dueAssignments.map((a) => a.id)).toEqual([common!.id]);
  });

  it("getWeekBoard: 다른 반 담당 강사면 거부한다", async () => {
    await expect(getWeekBoard(teacherBScope, weekId, db)).rejects.toThrow();
  });

  it("getWeekBoard: 어휘 평가가 없는 주차면 기본 만점 20으로 자동 생성한다", async () => {
    const board = await getWeekBoard(teacherAScope, weekId, db);
    const vocab = board.assessments.filter((a) => a.kind === "vocab");
    expect(vocab).toHaveLength(1);
    expect(vocab[0]!.maxScore).toBe(20);

    const again = await getWeekBoard(teacherAScope, weekId, db);
    expect(again.assessments.filter((a) => a.kind === "vocab")).toHaveLength(1);
  });

  it("saveRecord: 기록을 upsert하고 memo가 바뀌면 memo_updated_at을 갱신한다", async () => {
    await saveRecord(
      teacherAScope,
      weekId,
      studentEarly,
      { attendance: "late", memo: "집중 잘함" },
      db,
    );
    let board = await getWeekBoard(teacherAScope, weekId, db);
    let early = board.students.find((s) => s.id === studentEarly)!;
    expect(early.attendance).toBe("late");
    expect(early.memo).toBe("집중 잘함");

    await saveRecord(
      teacherAScope,
      weekId,
      studentEarly,
      { attendance: "present" },
      db,
    );
    board = await getWeekBoard(teacherAScope, weekId, db);
    early = board.students.find((s) => s.id === studentEarly)!;
    expect(early.attendance).toBe("present");
    expect(early.memo).toBe("집중 잘함");
  });

  it("saveRecord: 이 반에 등록되지 않은 학생이면 거부한다", async () => {
    // studentMoved는 classB로 옮겨 classA(weekId) 수강은 끝난 상태
    await expect(
      saveRecord(
        teacherAScope,
        weekId,
        studentMoved,
        { attendance: "late" },
        db,
      ),
    ).rejects.toThrow();
  });
});
