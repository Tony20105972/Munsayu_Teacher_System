import { describe, expect, it, beforeAll, afterAll } from "vitest";
import ExcelJS from "exceljs";
import { createTestDb } from "@/server/db/test-db";
import { eq } from "drizzle-orm";
import {
  auditLogs,
  branches,
  classes,
  enrollments,
  guardians,
  staff,
  students,
} from "@/server/db/schema";
import {
  archiveClass,
  assignTeachers,
  createClass,
  exportRoster,
  moveEnrollment,
  updateClass,
  updateStudent,
  upsertGuardian,
} from "./actions";
import type { Scope } from "@/server/auth/types";

describe("roster actions", () => {
  let db: Awaited<ReturnType<typeof createTestDb>>["db"];
  let close: () => Promise<void>;
  let branchA: string;
  let branchB: string;
  let classA: string;
  let classB: string;
  let studentA: string;
  let hqId: string;
  let managerAId: string;
  let teacherAId: string;
  let teacherBId: string;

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
      ])
      .returning({ id: students.id });
    studentA = insertedStudents[0]!.id;

    await db
      .insert(enrollments)
      .values([
        { studentId: studentA, classId: classA, startDate: "2026-01-01" },
      ]);

    const insertedStaff = await db
      .insert(staff)
      .values([
        {
          email: "hq@test.com",
          name: "본사",
          role: "hq_admin",
          branchId: null,
        },
        {
          email: "manager-a@test.com",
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
      ])
      .returning({ id: staff.id, email: staff.email });
    hqId = insertedStaff.find((r) => r.email === "hq@test.com")!.id;
    managerAId = insertedStaff.find(
      (r) => r.email === "manager-a@test.com",
    )!.id;
    teacherAId = insertedStaff.find(
      (r) => r.email === "teacher-a@test.com",
    )!.id;
    teacherBId = insertedStaff.find(
      (r) => r.email === "teacher-b@test.com",
    )!.id;
  });

  afterAll(async () => {
    await close();
  });

  const hqScope = (): Scope => ({ kind: "all", staffId: hqId });
  const managerAScope = (): Scope => ({
    kind: "branch",
    staffId: managerAId,
    branchId: branchA,
  });
  const teacherAScope = (): Scope => ({
    kind: "teacher",
    staffId: teacherAId,
    branchId: branchA,
    classIds: [classA],
  });

  it("teacher는 반을 만들지 못한다", async () => {
    await expect(
      createClass(
        teacherAScope(),
        {
          branchId: branchA,
          name: "C반",
          grade: "중1",
          weekday: 3,
          track: "독해반",
        },
        db,
      ),
    ).rejects.toThrow();
  });

  it("지점장은 다른 지점 반을 만들지 못한다", async () => {
    await expect(
      createClass(
        managerAScope(),
        {
          branchId: branchB,
          name: "C반",
          grade: "중1",
          weekday: 3,
          track: "독해반",
        },
        db,
      ),
    ).rejects.toThrow();
  });

  it("지점장은 자기 지점 반을 만들고 audit에 남는다", async () => {
    const created = await createClass(
      managerAScope(),
      {
        branchId: branchA,
        name: "C반",
        grade: "중1",
        weekday: 3,
        track: "독해반",
      },
      db,
    );
    expect(created.branchId).toBe(branchA);

    const logs = await db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.targetId, created.id));
    expect(logs.find((l) => l.action === "class.create")).toBeTruthy();
  });

  it("지점장이 다른 지점 반을 수정하면 404", async () => {
    await expect(
      updateClass(managerAScope(), classB, { name: "바뀐 이름" }, db),
    ).rejects.toThrow();
  });

  it("지점장은 자기 지점 반을 수정하고 audit에 남는다", async () => {
    const updated = await updateClass(
      managerAScope(),
      classA,
      { name: "바뀐 이름" },
      db,
    );
    expect(updated.name).toBe("바뀐 이름");

    const logs = await db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.targetId, classA));
    expect(logs.find((l) => l.action === "class.update")).toBeTruthy();
  });

  it("teacher가 자기 담당 반이어도 수정하지 못한다", async () => {
    await expect(
      updateClass(teacherAScope(), classA, { name: "또 바뀐 이름" }, db),
    ).rejects.toThrow();
  });

  it("지점장은 담당 강사를 지정하고 audit에 남는다", async () => {
    await assignTeachers(managerAScope(), classA, [], db);

    const logs = await db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.targetId, classA));
    expect(logs.find((l) => l.action === "class.assign")).toBeTruthy();
  });

  it("지점장은 다른 지점 강사를 담당으로 지정하지 못한다", async () => {
    await expect(
      assignTeachers(managerAScope(), classA, [teacherBId], db),
    ).rejects.toThrow();
  });

  it("지점장은 반을 보관 처리하고 audit에 남는다", async () => {
    const archived = await archiveClass(managerAScope(), classA, db);
    expect(archived.active).toBe(false);

    const logs = await db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.targetId, classA));
    expect(logs.find((l) => l.action === "class.update")).toBeTruthy();
  });

  it("teacher는 학생 정보를 수정하지 못한다", async () => {
    await expect(
      updateStudent(teacherAScope(), studentA, { grade: "중2" }, db),
    ).rejects.toThrow();
  });

  it("지점장은 자기 지점 학생을 수정하고 audit에 남는다", async () => {
    const updated = await updateStudent(
      managerAScope(),
      studentA,
      { grade: "중2" },
      db,
    );
    expect(updated.grade).toBe("중2");

    const logs = await db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.targetId, studentA));
    expect(logs.find((l) => l.action === "student.update")).toBeTruthy();
  });

  it("보호자 번호 형식이 틀리면 저장하지 않는다", async () => {
    await expect(
      upsertGuardian(managerAScope(), studentA, { phone: "02-123-4567" }, db),
    ).rejects.toThrow("휴대폰 번호 형식이 올바르지 않습니다.");
  });

  it("지점장은 보호자를 등록하고 audit에 남는다", async () => {
    const created = await upsertGuardian(
      managerAScope(),
      studentA,
      {
        name: "김보호자",
        relation: "모",
        phone: "010-0000-0012",
        isPrimary: true,
      },
      db,
    );
    expect(created.phone).toBe("01000000012");

    const logs = await db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.targetId, created.id));
    expect(logs.find((l) => l.action === "guardian.upsert")).toBeTruthy();

    const [row] = await db
      .select()
      .from(guardians)
      .where(eq(guardians.id, created.id));
    expect(row!.isPrimary).toBe(true);
  });

  it("지점장은 학생 수강 반을 옮기고 audit에 남는다", async () => {
    const moved = await moveEnrollment(
      hqScope(),
      studentA,
      classA,
      classB,
      "2026-02-01",
      db,
    );
    expect(moved.classId).toBe(classB);

    const open = await db
      .select()
      .from(enrollments)
      .where(eq(enrollments.studentId, studentA));
    const ended = open.find((e) => e.classId === classA);
    expect(ended?.endDate).toBe("2026-02-01");

    const logs = await db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.targetId, studentA));
    expect(logs.find((l) => l.action === "enrollment.move")).toBeTruthy();
  });

  it("teacher는 명단을 내려받지 못한다", async () => {
    await expect(
      exportRoster(teacherAScope(), undefined, db),
    ).rejects.toThrow();
  });

  it("본사는 전체 명단을 내려받고 audit에 남는다", async () => {
    const buffer = await exportRoster(hqScope(), undefined, db);

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer as unknown as ExcelJS.Buffer);
    const sheet = workbook.getWorksheet("명단")!;
    expect(sheet.getRow(1).values).toEqual([
      undefined,
      "학생명",
      "학년",
      "학교",
      "반",
      "상태",
      "보호자명",
      "관계",
      "휴대폰",
    ]);
    const studentRow = sheet.getRow(2).values as unknown[];
    expect(studentRow).toEqual([
      undefined,
      "김학생",
      "중2",
      "",
      "B반",
      "재원",
      "김보호자",
      "모",
      "010-0000-0012",
    ]);

    const logs = await db.select().from(auditLogs);
    expect(logs.find((l) => l.action === "roster.export")).toBeTruthy();
  });

  it("지점장은 자기 지점 학생만 명단에 포함한다", async () => {
    const buffer = await exportRoster(managerAScope(), undefined, db);

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer as unknown as ExcelJS.Buffer);
    const sheet = workbook.getWorksheet("명단")!;
    expect(sheet.rowCount).toBe(1);
  });
});
