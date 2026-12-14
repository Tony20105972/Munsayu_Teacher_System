import { describe, expect, it, beforeAll, afterAll } from "vitest";
import { createTestDb } from "@/server/db/test-db";
import {
  branches,
  classes,
  enrollments,
  guardians,
  students,
} from "@/server/db/schema";
import { listClasses, listStudents, getStudent } from "./queries";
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
});
