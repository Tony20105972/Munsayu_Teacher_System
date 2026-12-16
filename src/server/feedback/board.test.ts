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
import { config } from "@/server/config";
import { getFeedbackBoard } from "./board";
import { saveFeedback } from "./actions";

describe("feedback: getFeedbackBoard", () => {
  let db: Awaited<ReturnType<typeof createTestDb>>["db"];
  let close: () => Promise<void>;
  let classA: string;
  let studentPresent: string;
  let studentAbsent: string;
  let studentNoRecord: string;
  let weekId: string;

  let teacherScope: Scope;

  beforeAll(async () => {
    const testDb = await createTestDb();
    db = testDb.db;
    close = testDb.close;

    const [branch] = await db
      .insert(branches)
      .values({ name: "대치본원" })
      .returning({ id: branches.id });

    const [cls] = await db
      .insert(classes)
      .values({
        branchId: branch!.id,
        name: "A반",
        grade: "중1",
        weekday: 3,
        track: "독해반",
      })
      .returning({ id: classes.id });
    classA = cls!.id;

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
        {
          branchId: branch!.id,
          name: "박학생",
          givenName: "하늘",
          grade: "중1",
        },
      ])
      .returning({ id: students.id });
    studentPresent = insertedStudents[0]!.id;
    studentAbsent = insertedStudents[1]!.id;
    studentNoRecord = insertedStudents[2]!.id;

    await db.insert(enrollments).values([
      { studentId: studentPresent, classId: classA, startDate: "2026-01-01" },
      { studentId: studentAbsent, classId: classA, startDate: "2026-01-01" },
      { studentId: studentNoRecord, classId: classA, startDate: "2026-01-01" },
    ]);

    const [teacherRow] = await db
      .insert(staff)
      .values({
        branchId: branch!.id,
        email: "teacher@example.com",
        name: "강사",
        role: "teacher",
      })
      .returning({ id: staff.id });

    await db
      .insert(staffClassAssignments)
      .values({ staffId: teacherRow!.id, classId: classA });

    teacherScope = {
      kind: "teacher",
      staffId: teacherRow!.id,
      branchId: branch!.id,
      classIds: [classA],
    };

    const [week] = await db
      .insert(classWeeks)
      .values({ classId: classA, date: "2026-12-16", topic: "동화 읽기" })
      .returning({ id: classWeeks.id });
    weekId = week!.id;

    await db.insert(lessonRecords).values([
      { classWeekId: weekId, studentId: studentPresent, attendance: "present" },
      { classWeekId: weekId, studentId: studentAbsent, attendance: "absent" },
    ]);

    const [vocab] = await db
      .insert(assessments)
      .values({ classWeekId: weekId, kind: "vocab", maxScore: "20" })
      .returning({ id: assessments.id });
    await db.insert(assessmentResults).values({
      assessmentId: vocab!.id,
      studentId: studentPresent,
      score: "16",
    });
  });

  afterAll(async () => {
    await close();
  });

  it("학생 목록 상태: 기록 없음은 작성 전, 결석은 결석으로 계산한다", async () => {
    const board = await getFeedbackBoard(teacherScope, weekId, undefined, db);
    const byId = Object.fromEntries(
      board.students.map((s) => [s.id, s.status]),
    );
    expect(byId[studentNoRecord]).toBe("not_started");
    expect(byId[studentAbsent]).toBe("absent");
    expect(byId[studentPresent]).toBe("not_started");
  });

  it("선택한 학생의 원문(어휘, 메모)과 호칭 치환, 문자 미리보기를 돌려준다", async () => {
    await saveFeedback(
      teacherScope,
      weekId,
      studentPresent,
      {
        strength: "{호칭}는 책을 열심히 읽었습니다",
        improve: "다음 주에는 발표를 더 해 봅시다",
        comment: "성실하게 참여했습니다",
      },
      db,
    );

    const board = await getFeedbackBoard(
      teacherScope,
      weekId,
      studentPresent,
      db,
    );
    const selected = board.selected!;

    expect(selected.source.vocab).toEqual({
      score: 16,
      maxScore: 20,
      percent: 80,
    });
    expect(selected.draft.status).toBe("draft");
    expect(selected.honorificPreview.strength).toBe(
      "민준이는 책을 열심히 읽었습니다",
    );
    expect(selected.message.text).toContain("민준");
    expect(selected.message.text).toContain("80%");
    expect(selected.message.bytes).toBeGreaterThan(0);
    expect(selected.message.overLimit).toBe(false);
    expect(selected.message.bytes).toBeLessThanOrEqual(
      config.messageFormat.limits.lmsBytes,
    );
  });

  it("수업 주제가 매우 길면 문자 미리보기 바이트 수가 2000을 넘어 경고 표시된다", async () => {
    const [longTopicWeek] = await db
      .insert(classWeeks)
      .values({ classId: classA, date: "2026-12-23", topic: "가".repeat(900) })
      .returning({ id: classWeeks.id });

    const board = await getFeedbackBoard(
      teacherScope,
      longTopicWeek!.id,
      studentPresent,
      db,
    );
    const selected = board.selected!;

    expect(selected.message.bytes).toBeGreaterThan(
      config.messageFormat.limits.lmsBytes,
    );
    expect(selected.message.overLimit).toBe(true);
  });

  it("어휘 점수가 지난주보다 내려가면 문자 미리보기에 '이번 주' 점수를 쓴다 (지난주로 잘못 표시하지 않는다)", async () => {
    const [downWeek] = await db
      .insert(classWeeks)
      .values({ classId: classA, date: "2026-12-18" })
      .returning({ id: classWeeks.id });
    const [vocab] = await db
      .insert(assessments)
      .values({ classWeekId: downWeek!.id, kind: "vocab", maxScore: "20" })
      .returning({ id: assessments.id });
    await db.insert(assessmentResults).values({
      assessmentId: vocab!.id,
      studentId: studentPresent,
      score: "10",
    });

    const board = await getFeedbackBoard(
      teacherScope,
      downWeek!.id,
      studentPresent,
      db,
    );
    const selected = board.selected!;

    expect(selected.source.vocab).toEqual({
      score: 10,
      maxScore: 20,
      percent: 50,
    });
    expect(selected.message.text).toContain("이번 주 50%");
    expect(selected.message.text).not.toContain("지난주 50%");
  });

  it("어휘 시험이 없는 학생은 문자 미리보기에 '어휘 시험이 없었습니다'를 쓴다", async () => {
    const board = await getFeedbackBoard(
      teacherScope,
      weekId,
      studentNoRecord,
      db,
    );
    expect(board.selected!.source.vocab).toBeNull();
    expect(board.selected!.message.text).toContain(
      config.messageFormat.empty.noVocabTest,
    );
  });

  it("다른 반 학생 id로 선택하면 404로 거부한다", async () => {
    await expect(
      getFeedbackBoard(
        teacherScope,
        weekId,
        "00000000-0000-0000-0000-000000000000",
        db,
      ),
    ).rejects.toThrow();
  });
});
