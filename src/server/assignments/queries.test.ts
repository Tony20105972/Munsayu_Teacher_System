import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb } from "@/server/db/test-db";
import {
  auditLogs,
  branches,
  classes,
  enrollments,
  staff,
  staffClassAssignments,
  students,
} from "@/server/db/schema";
import type { Scope } from "@/server/auth/types";
import { ensureWeek } from "@/server/lessons/queries";
import {
  archiveAssignment,
  completionRate,
  createAssignment,
  listAssigned,
  listDue,
  listDueWithStatus,
  toggleStatus,
  updateAssignment,
} from "./queries";

describe("assignments: createAssignment, updateAssignment, archiveAssignment, listAssigned, listDue, toggleStatus, completionRate", () => {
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
  });

  afterAll(async () => {
    await close();
  });

  it("createAssignment: 다른 반 담당 강사면 거부한다", async () => {
    await expect(
      createAssignment(
        teacherBScope,
        {
          classId: classA,
          assignedWeekId: weekId,
          dueDate: "2026-12-23",
          kind: "reading",
          title: "독해 문제집 10쪽",
        },
        db,
      ),
    ).rejects.toThrow();
  });

  it("createAssignment: studentId가 이 반에 등록되지 않았으면 거부한다", async () => {
    await expect(
      createAssignment(
        teacherAScope,
        {
          classId: classA,
          assignedWeekId: weekId,
          dueDate: "2026-12-23",
          kind: "exercise",
          title: "개별 과제",
          studentId: otherClassStudent,
        },
        db,
      ),
    ).rejects.toThrow();
  });

  it("createAssignment, listAssigned: 반 공통 과제를 만들고 조회한다", async () => {
    const id = await createAssignment(
      teacherAScope,
      {
        classId: classA,
        assignedWeekId: weekId,
        dueDate: "2026-12-23",
        kind: "reading",
        title: "독해 문제집 10쪽",
      },
      db,
    );

    const list = await listAssigned(teacherAScope, weekId, db);
    expect(list.map((a) => a.id)).toContain(id);
  });

  it("updateAssignment: 제목과 마감일을 바꾼다", async () => {
    const id = await createAssignment(
      teacherAScope,
      {
        classId: classA,
        assignedWeekId: weekId,
        dueDate: "2026-12-23",
        kind: "exercise",
        title: "원래 제목",
      },
      db,
    );
    await updateAssignment(
      teacherAScope,
      id,
      { title: "바뀐 제목", dueDate: "2026-12-24" },
      db,
    );

    const due = await listDue(teacherAScope, classA, "2026-12-24", db);
    expect(due.find((a) => a.id === id)?.title).toBe("바뀐 제목");
  });

  it("archiveAssignment: 완료 표시에서 빠지고 audit 로그를 남긴다", async () => {
    const id = await createAssignment(
      teacherAScope,
      {
        classId: classA,
        assignedWeekId: weekId,
        dueDate: "2026-12-30",
        kind: "other",
        title: "없앨 과제",
      },
      db,
    );
    await archiveAssignment(teacherAScope, id, db);

    const due = await listDue(teacherAScope, classA, "2026-12-30", db);
    expect(due.find((a) => a.id === id)).toBeUndefined();

    const logs = await db
      .select()
      .from(auditLogs)
      .where(
        and(
          eq(auditLogs.action, "assignment.archive"),
          eq(auditLogs.targetId, id),
        ),
      );
    expect(logs.length).toBe(1);
  });

  it("toggleStatus, completionRate: 공통 과제와 개별 과제 완료율을 계산한다", async () => {
    const common = await createAssignment(
      teacherAScope,
      {
        classId: classA,
        assignedWeekId: weekId,
        dueDate: "2027-01-06",
        kind: "reading",
        title: "공통 과제",
      },
      db,
    );
    const own = await createAssignment(
      teacherAScope,
      {
        classId: classA,
        assignedWeekId: weekId,
        dueDate: "2027-01-06",
        kind: "rewrite",
        title: "개별 과제",
        studentId: student,
      },
      db,
    );

    await toggleStatus(teacherAScope, common, student, true, db);

    const rate = await completionRate(
      teacherAScope,
      student,
      "2027-01-01",
      "2027-01-07",
      db,
    );
    expect(rate).toEqual({ done: 1, total: 2 });

    await toggleStatus(teacherAScope, own, student, true, db);
    const rateAfter = await completionRate(
      teacherAScope,
      student,
      "2027-01-01",
      "2027-01-07",
      db,
    );
    expect(rateAfter).toEqual({ done: 2, total: 2 });
  });

  it("toggleStatus: studentId가 이 반에 등록되지 않았으면 거부한다", async () => {
    const common = await createAssignment(
      teacherAScope,
      {
        classId: classA,
        assignedWeekId: weekId,
        dueDate: "2027-01-06",
        kind: "reading",
        title: "공통 과제",
      },
      db,
    );
    await expect(
      toggleStatus(teacherAScope, common, otherClassStudent, true, db),
    ).rejects.toThrow();
  });

  it("listDueWithStatus: 마감 과제와 완료 상태를 함께 돌려준다", async () => {
    const id = await createAssignment(
      teacherAScope,
      {
        classId: classA,
        assignedWeekId: weekId,
        dueDate: "2027-02-03",
        kind: "reading",
        title: "완료 상태 확인용 과제",
      },
      db,
    );
    await toggleStatus(teacherAScope, id, student, true, db);

    const { due, statuses } = await listDueWithStatus(
      teacherAScope,
      classA,
      "2027-02-03",
      db,
    );
    expect(due.map((a) => a.id)).toContain(id);
    expect(
      statuses.some(
        (s) => s.assignmentId === id && s.studentId === student && s.done,
      ),
    ).toBe(true);

    await expect(
      listDueWithStatus(teacherBScope, classA, "2027-02-03", db),
    ).rejects.toThrow();
  });
});
