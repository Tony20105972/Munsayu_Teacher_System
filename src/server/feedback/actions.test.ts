import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb } from "@/server/db/test-db";
import {
  assessmentResults,
  assessments,
  branches,
  classes,
  classWeeks,
  enrollments,
  lessonRecords,
  staff,
  staffClassAssignments,
  students,
} from "@/server/db/schema";
import type { Scope } from "@/server/auth/types";
import { getFeedbackBoard } from "./board";
import {
  approve,
  approveAll,
  copyFromLastWeek,
  saveFeedback,
  unapprove,
} from "./actions";

describe("feedback: saveFeedback, approve, approveAll, unapprove, copyFromLastWeek", () => {
  let db: Awaited<ReturnType<typeof createTestDb>>["db"];
  let close: () => Promise<void>;
  let classA: string;
  let classB: string;
  let studentA: string;
  let studentB: string;
  let prevWeekId: string;
  let weekId: string;

  let teacherAScope: Scope;
  let teacherBScope: Scope;

  beforeAll(async () => {
    const testDb = await createTestDb();
    db = testDb.db;
    close = testDb.close;

    const [branch] = await db
      .insert(branches)
      .values({ name: "분당" })
      .returning({ id: branches.id });

    const insertedClasses = await db
      .insert(classes)
      .values([
        {
          branchId: branch!.id,
          name: "A반",
          grade: "중1",
          weekday: 3,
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
          givenName: "민준",
          grade: "중1",
        },
        {
          branchId: branch!.id,
          name: "이학생",
          givenName: "서아",
          grade: "중1",
        },
      ])
      .returning({ id: students.id });
    studentA = insertedStudents[0]!.id;
    studentB = insertedStudents[1]!.id;

    await db.insert(enrollments).values([
      { studentId: studentA, classId: classA, startDate: "2026-01-01" },
      { studentId: studentB, classId: classA, startDate: "2026-01-01" },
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

    const insertedWeeks = await db
      .insert(classWeeks)
      .values([
        { classId: classA, date: "2026-12-09", topic: "지난주 수업" },
        { classId: classA, date: "2026-12-16", topic: "이번주 수업" },
      ])
      .returning({ id: classWeeks.id });
    prevWeekId = insertedWeeks[0]!.id;
    weekId = insertedWeeks[1]!.id;

    const [prevVocab] = await db
      .insert(assessments)
      .values({ classWeekId: prevWeekId, kind: "vocab", maxScore: "20" })
      .returning({ id: assessments.id });
    await db.insert(assessmentResults).values({
      assessmentId: prevVocab!.id,
      studentId: studentA,
      score: "10",
    });
  });

  afterAll(async () => {
    await close();
  });

  it("saveFeedback: 처음 저장하면 draft 상태로 만든다", async () => {
    await saveFeedback(
      teacherAScope,
      weekId,
      studentA,
      {
        strength: "책을 열심히 읽었습니다",
        improve: "발표를 더 해 봅시다",
        comment: "성실하게 참여했습니다",
      },
      db,
    );
    const board = await getFeedbackBoard(teacherAScope, weekId, studentA, db);
    expect(board.selected!.draft.status).toBe("draft");
    expect(board.selected!.issues).toEqual([]);
  });

  it("saveFeedback: 검사에 실패하면 needs_fix", async () => {
    await saveFeedback(
      teacherAScope,
      weekId,
      studentB,
      { strength: "", improve: "발표를 더 해 봅시다", comment: "잘했습니다" },
      db,
    );
    const board = await getFeedbackBoard(teacherAScope, weekId, studentB, db);
    expect(board.selected!.draft.status).toBe("needs_fix");
    expect(board.selected!.issues.some((i) => i.code === "empty")).toBe(true);
  });

  it("saveFeedback: 다른 반 담당 강사면 거부한다", async () => {
    await expect(
      saveFeedback(
        teacherBScope,
        weekId,
        studentA,
        { strength: "a", improve: "b", comment: "c" },
        db,
      ),
    ).rejects.toThrow();
  });

  it("saveFeedback: 결석한 학생은 저장을 거부한다", async () => {
    const [absentWeek] = await db
      .insert(classWeeks)
      .values({ classId: classA, date: "2026-12-30" })
      .returning({ id: classWeeks.id });
    await db.insert(lessonRecords).values({
      classWeekId: absentWeek!.id,
      studentId: studentB,
      attendance: "absent",
    });

    await expect(
      saveFeedback(
        teacherAScope,
        absentWeek!.id,
        studentB,
        { strength: "a", improve: "b", comment: "c" },
        db,
      ),
    ).rejects.toThrow();
  });

  it("approve: needs_fix 상태는 거부한다", async () => {
    const board = await getFeedbackBoard(teacherAScope, weekId, studentB, db);
    await expect(
      approve(teacherAScope, board.selected!.draft.id!, db),
    ).rejects.toThrow();
  });

  it("approve: draft 상태면 승인된다", async () => {
    const board = await getFeedbackBoard(teacherAScope, weekId, studentA, db);
    await approve(teacherAScope, board.selected!.draft.id!, db);
    const after = await getFeedbackBoard(teacherAScope, weekId, studentA, db);
    expect(after.selected!.draft.status).toBe("approved");
  });

  it("saveFeedback: 승인된 피드백은 바로 고칠 수 없다", async () => {
    await expect(
      saveFeedback(
        teacherAScope,
        weekId,
        studentA,
        { strength: "a", improve: "b", comment: "c" },
        db,
      ),
    ).rejects.toThrow();
  });

  it("unapprove: 승인을 취소하면 다시 draft가 된다", async () => {
    const board = await getFeedbackBoard(teacherAScope, weekId, studentA, db);
    await unapprove(teacherAScope, board.selected!.draft.id!, db);
    const after = await getFeedbackBoard(teacherAScope, weekId, studentA, db);
    expect(after.selected!.draft.status).toBe("draft");
  });

  it("unapprove: 이미 승인 취소된(draft) 것을 다시 불러도 아무 일도 하지 않는다", async () => {
    const board = await getFeedbackBoard(teacherAScope, weekId, studentA, db);
    await unapprove(teacherAScope, board.selected!.draft.id!, db);
    const after = await getFeedbackBoard(teacherAScope, weekId, studentA, db);
    expect(after.selected!.draft.status).toBe("draft");
  });

  it("copyFromLastWeek: 지난주 학생 기록이 없으면 null", async () => {
    const copied = await copyFromLastWeek(teacherAScope, weekId, studentA, db);
    expect(copied).toBeNull();
  });

  it("copyFromLastWeek: 지난주 피드백이 있으면 그대로 돌려준다", async () => {
    await saveFeedback(
      teacherAScope,
      prevWeekId,
      studentA,
      {
        strength: "지난주 강점",
        improve: "지난주 보완",
        comment: "지난주 코멘트",
      },
      db,
    );
    const copied = await copyFromLastWeek(teacherAScope, weekId, studentA, db);
    expect(copied).toEqual({
      strength: "지난주 강점",
      improve: "지난주 보완",
      comment: "지난주 코멘트",
    });
  });

  it("approveAll: 그 주 검사 통과한 draft를 모두 승인하고 개수를 돌려준다", async () => {
    await saveFeedback(
      teacherAScope,
      weekId,
      studentB,
      {
        strength: "새로 쓴 강점",
        improve: "발표를 더 해 봅시다",
        comment: "잘했습니다",
      },
      db,
    );
    const count = await approveAll(teacherAScope, weekId, db);
    expect(count).toBe(2); // studentA(unapprove 뒤 draft), studentB

    const board = await getFeedbackBoard(teacherAScope, weekId, undefined, db);
    for (const student of board.students) {
      expect(student.status).toBe("approved");
    }
  });
});
