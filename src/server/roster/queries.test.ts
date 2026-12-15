import { describe, expect, it, beforeAll, afterAll } from "vitest";
import { createTestDb } from "@/server/db/test-db";
import {
  branches,
  classes,
  enrollments,
  guardians,
  staff,
  staffClassAssignments,
  students,
} from "@/server/db/schema";
import {
  listClasses,
  listStudents,
  getStudent,
  getClass,
  listClassTeacherIds,
  listBranchTeachers,
  getGuardians,
  getStudentEnrollment,
} from "./queries";
import type { Scope } from "@/server/auth/types";

describe("roster queries: listClasses, listStudents, getStudent", () => {
  let db: Awaited<ReturnType<typeof createTestDb>>["db"];
  let close: () => Promise<void>;
  let branchA: string;
  let branchB: string;
  let classA: string;
  let classB: string;
  let studentA: string;
  let studentB: string;
  let studentNoEnrollment: string;
  let teacherStaffId: string;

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

    const insertedClasses = await db
      .insert(classes)
      .values([
        {
          branchId: branchA,
          name: "A반",
          grade: "중1",
          weekday: 1,
          track: "독해반",
        },
        {
          branchId: branchB,
          name: "B반",
          grade: "중2",
          weekday: 2,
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
          branchId: branchA,
          name: "김학생",
          givenName: "학생",
          grade: "중1",
        },
        {
          branchId: branchB,
          name: "이학생",
          givenName: "학생",
          grade: "중2",
        },
      ])
      .returning({ id: students.id });
    studentA = insertedStudents[0]!.id;
    studentB = insertedStudents[1]!.id;

    await db.insert(enrollments).values([
      { studentId: studentA, classId: classA, startDate: "2026-01-01" },
      { studentId: studentB, classId: classB, startDate: "2026-01-01" },
    ]);

    await db.insert(guardians).values([
      {
        studentId: studentA,
        name: "김보호자",
        relation: "모",
        phone: "01000000012",
        isPrimary: true,
      },
    ]);

    const insertedNoEnrollment = await db
      .insert(students)
      .values([
        {
          branchId: branchA,
          name: "박학생",
          givenName: "학생",
          grade: "중1",
        },
      ])
      .returning({ id: students.id });
    studentNoEnrollment = insertedNoEnrollment[0]!.id;

    const insertedStaff = await db
      .insert(staff)
      .values([
        {
          branchId: branchA,
          email: "teacher-a@example.com",
          name: "강사A",
          role: "teacher",
        },
        {
          branchId: branchB,
          email: "manager-b@example.com",
          name: "실장B",
          role: "branch_manager",
        },
      ])
      .returning({ id: staff.id });
    teacherStaffId = insertedStaff[0]!.id;

    await db
      .insert(staffClassAssignments)
      .values([{ staffId: teacherStaffId, classId: classA }]);
  });

  afterAll(async () => {
    await close();
  });

  const hqScope: Scope = { kind: "all", staffId: "" };
  const managerAScope = (): Scope => ({
    kind: "branch",
    staffId: "",
    branchId: branchA,
  });
  const teacherAScope = (): Scope => ({
    kind: "teacher",
    staffId: "",
    branchId: branchA,
    classIds: [classA],
  });
  const managerBScope = (): Scope => ({
    kind: "branch",
    staffId: "",
    branchId: branchB,
  });

  it("본사는 모든 반을 본다", async () => {
    const rows = await listClasses(hqScope, db);
    expect(rows.length).toBe(2);
  });

  it("지점장은 자기 지점 반만 본다", async () => {
    const rows = await listClasses(managerAScope(), db);
    expect(rows.every((r) => r.branchId === branchA)).toBe(true);
    expect(rows.find((r) => r.id === classB)).toBeUndefined();
  });

  it("teacher는 담당 반만 본다", async () => {
    const rows = await listClasses(teacherAScope(), db);
    expect(rows.map((r) => r.id)).toEqual([classA]);
  });

  it("지점장은 자기 지점 학생만 보고 보호자 번호는 가려진다", async () => {
    const rows = await listStudents(managerAScope(), {}, db);
    expect(rows.every((r) => r.id !== studentB)).toBe(true);
    const row = rows.find((r) => r.id === studentA);
    expect(row?.guardianPhone).toBe("010-00**-**12");
  });

  it("teacher는 담당 반 수강생만 본다", async () => {
    const rows = await listStudents(teacherAScope(), {}, db);
    expect(rows.map((r) => r.id)).toEqual([studentA]);
  });

  it("classId로 걸러진다", async () => {
    const rows = await listStudents(hqScope, { classId: classA }, db);
    expect(rows.map((r) => r.id)).toEqual([studentA]);
  });

  it("본사는 어떤 학생이든 조회한다", async () => {
    const row = await getStudent(hqScope, studentB, db);
    expect(row?.id).toBe(studentB);
  });

  it("지점장이 다른 지점 학생을 조회하면 null", async () => {
    const row = await getStudent(managerAScope(), studentB, db);
    expect(row).toBeNull();
  });

  it("getClass: 본사는 어떤 반이든 조회한다", async () => {
    const row = await getClass(hqScope, classA, db);
    expect(row.id).toBe(classA);
  });

  it("getClass: 지점장이 다른 지점 반을 조회하면 notFound", async () => {
    await expect(getClass(managerBScope(), classA, db)).rejects.toThrow();
  });

  it("listClassTeacherIds: 반 담당 강사 id를 반환한다", async () => {
    const ids = await listClassTeacherIds(hqScope, classA, db);
    expect(ids).toEqual([teacherStaffId]);
  });

  it("listClassTeacherIds: scope 밖 반이면 notFound", async () => {
    await expect(
      listClassTeacherIds(managerBScope(), classA, db),
    ).rejects.toThrow();
  });

  it("listBranchTeachers: 지점의 teacher만 반환한다", async () => {
    const rows = await listBranchTeachers(hqScope, branchA, db);
    expect(rows.map((r) => r.id)).toEqual([teacherStaffId]);
  });

  it("listBranchTeachers: scope 밖 지점이면 notFound", async () => {
    await expect(
      listBranchTeachers(managerBScope(), branchA, db),
    ).rejects.toThrow();
  });

  it("getGuardians: scope 안 학생의 보호자를 반환한다", async () => {
    const rows = await getGuardians(hqScope, studentA, db);
    expect(rows.map((r) => r.studentId)).toEqual([studentA]);
  });

  it("getGuardians: scope 밖 학생이면 notFound", async () => {
    await expect(getGuardians(managerAScope(), studentB, db)).rejects.toThrow();
  });

  it("getStudentEnrollment: 현재 수강 중인 반 id를 반환한다", async () => {
    const classId = await getStudentEnrollment(hqScope, studentA, db);
    expect(classId).toBe(classA);
  });

  it("getStudentEnrollment: 수강 중인 반이 없으면 null", async () => {
    const classId = await getStudentEnrollment(
      hqScope,
      studentNoEnrollment,
      db,
    );
    expect(classId).toBeNull();
  });

  it("getStudentEnrollment: scope 밖 학생이면 notFound", async () => {
    await expect(
      getStudentEnrollment(managerAScope(), studentB, db),
    ).rejects.toThrow();
  });
});
