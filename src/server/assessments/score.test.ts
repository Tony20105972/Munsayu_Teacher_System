import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb } from "@/server/db/test-db";
import {
  assessmentResults,
  branches,
  classes,
  enrollments,
  staff,
  staffClassAssignments,
  students,
} from "@/server/db/schema";
import type { Scope } from "@/server/auth/types";
import { ensureWeek, saveRecord } from "@/server/lessons/queries";
import { ensureAssessment, setScore, vocabHistory } from "./queries";

describe("assessments: ensureAssessment, setScore, vocabHistory", () => {
  let db: Awaited<ReturnType<typeof createTestDb>>["db"];
  let close: () => Promise<void>;
  let classA: string;
  let classB: string;
  let student: string;
  let otherClassStudent: string;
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
          givenName: "학생",
          grade: "중1",
        },
        {
          branchId: branch!.id,
          name: "최학생",
          givenName: "학생",
          grade: "중2",
        },
      ])
      .returning({ id: students.id });
    student = insertedStudents[0]!.id;
    otherClassStudent = insertedStudents[1]!.id;

    await db.insert(enrollments).values([
      { studentId: student, classId: classA, startDate: "2026-01-01" },
      {
        studentId: otherClassStudent,
        classId: classB,
        startDate: "2026-01-01",
      },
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
    teacherAScope = {
      kind: "teacher",
      staffId: insertedStaff[0]!.id,
      branchId: branch!.id,
      classIds: [classA],
    };
    teacherBScope = {
      kind: "teacher",
      staffId: insertedStaff[1]!.id,
      branchId: branch!.id,
      classIds: [classB],
    };

    await db.insert(staffClassAssignments).values([
      { staffId: teacherAScope.staffId, classId: classA },
      { staffId: teacherBScope.staffId, classId: classB },
    ]);

    weekId = await ensureWeek(teacherAScope, classA, "2026-12-16", db);
    await saveRecord(teacherAScope, weekId, student, {}, db);
  });

  afterAll(async () => {
    await close();
  });

  function resultsFor(assessmentId: string, studentId: string) {
    return db
      .select()
      .from(assessmentResults)
      .where(
        and(
          eq(assessmentResults.assessmentId, assessmentId),
          eq(assessmentResults.studentId, studentId),
        ),
      );
  }

  it("ensureAssessment: 어휘는 주차당 1개만 만든다", async () => {
    const first = await ensureAssessment(
      teacherAScope,
      weekId,
      "vocab",
      20,
      undefined,
      db,
    );
    const again = await ensureAssessment(
      teacherAScope,
      weekId,
      "vocab",
      20,
      undefined,
      db,
    );
    expect(again).toBe(first);
  });

  it("ensureAssessment: 다른 반 담당 강사면 거부한다", async () => {
    await expect(
      ensureAssessment(teacherBScope, weekId, "reading", 10, undefined, db),
    ).rejects.toThrow();
  });

  it("setScore: 만점을 넘는 점수는 거부한다", async () => {
    const assessmentId = await ensureAssessment(
      teacherAScope,
      weekId,
      "vocab",
      20,
      undefined,
      db,
    );
    await expect(
      setScore(teacherAScope, assessmentId, student, 21, db),
    ).rejects.toThrow();
  });

  it("setScore: 이 반에 등록되지 않은 학생이면 거부한다", async () => {
    const assessmentId = await ensureAssessment(
      teacherAScope,
      weekId,
      "vocab",
      20,
      undefined,
      db,
    );
    await expect(
      setScore(teacherAScope, assessmentId, otherClassStudent, 10, db),
    ).rejects.toThrow();
  });

  it("setScore: null이면 결과를 삭제한다", async () => {
    const assessmentId = await ensureAssessment(
      teacherAScope,
      weekId,
      "vocab",
      20,
      undefined,
      db,
    );
    await setScore(teacherAScope, assessmentId, student, 15, db);
    expect((await resultsFor(assessmentId, student)).length).toBe(1);

    await setScore(teacherAScope, assessmentId, student, null, db);
    expect((await resultsFor(assessmentId, student)).length).toBe(0);
  });

  it("vocabHistory: 날짜순으로 퍼센트를 돌려준다", async () => {
    const assessmentId = await ensureAssessment(
      teacherAScope,
      weekId,
      "vocab",
      20,
      undefined,
      db,
    );
    await setScore(teacherAScope, assessmentId, student, 18, db);

    const history = await vocabHistory(
      teacherAScope,
      student,
      "2026-12-16",
      4,
      db,
    );
    expect(history).toEqual([{ date: "2026-12-16", percent: 90 }]);
  });
});
