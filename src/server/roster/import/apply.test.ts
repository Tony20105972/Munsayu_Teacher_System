import { and, eq } from "drizzle-orm";
import { describe, expect, it, beforeAll, afterAll } from "vitest";
import { createTestDb } from "@/server/db/test-db";
import {
  branches,
  classes,
  enrollments,
  guardians,
  rosterImports,
  staff,
  staffClassAssignments,
  students,
} from "@/server/db/schema";
import type { Scope } from "@/server/auth/types";
import { applyCourses, applyRoster } from "./apply";
import type { CourseItem } from "./courses";
import type { RosterRow } from "./roster";

describe("applyCourses, applyRoster", () => {
  let db: Awaited<ReturnType<typeof createTestDb>>["db"];
  let close: () => Promise<void>;
  let branchId: string;
  let staffId: string;
  let scope: Scope;

  beforeAll(async () => {
    const testDb = await createTestDb();
    db = testDb.db;
    close = testDb.close;

    const [branch] = await db
      .insert(branches)
      .values({ name: "대치본원" })
      .returning({ id: branches.id });
    branchId = branch!.id;

    const [inserted] = await db
      .insert(staff)
      .values({
        email: "manager@test.com",
        name: "실장",
        role: "branch_manager",
        branchId,
      })
      .returning({ id: staff.id });
    staffId = inserted!.id;
    scope = { kind: "branch", staffId, branchId };
  });

  afterAll(async () => {
    await close();
  });

  async function createImport(
    kind: "courses" | "roster",
    rows: unknown,
  ): Promise<string> {
    const [row] = await db
      .insert(rosterImports)
      .values({
        branchId,
        kind,
        createdBy: staffId,
        fileName: "test.xlsx",
        rows,
        // 기본 출석반 열이 있던 파일처럼: classKey가 이미 실제 classdayLabel이라
        // 반을 새로 고르거나 만들 필요가 없다
        courseSlot:
          kind === "roster"
            ? {
                day: "토",
                start: "10:00",
                end: "13:00",
                hasBaseClassColumn: true,
              }
            : null,
        status: "preview",
      })
      .returning({ id: rosterImports.id });
    return row!.id;
  }

  const COURSE_ITEMS: CourseItem[] = [
    {
      name: "예비5 논리반",
      weekday: 6,
      startTime: "10:00",
      endTime: "13:00",
      grade: "초4",
      track: "논리반",
      classdayLabel: "예비5 논리반 토 10:00",
    },
    {
      name: "예비6 논리반",
      weekday: 6,
      startTime: "10:00",
      endTime: "13:00",
      grade: "초4",
      track: "논리반",
      classdayLabel: "예비6 논리반 토 10:00",
    },
  ];

  it("과정 현황을 반영하면 반이 추가되고, 같은 파일을 다시 반영하면 모두 그대로", async () => {
    const importId1 = await createImport("courses", COURSE_ITEMS);
    const summary1 = await applyCourses(scope, importId1, db);
    expect(summary1).toEqual({ added: 2, updated: 0, same: 0 });

    const rows = await db
      .select()
      .from(classes)
      .where(eq(classes.branchId, branchId));
    expect(rows).toHaveLength(2);

    const [import1] = await db
      .select()
      .from(rosterImports)
      .where(eq(rosterImports.id, importId1));
    expect(import1!.status).toBe("applied");
    expect(import1!.rows).toBeNull();

    const importId2 = await createImport("courses", COURSE_ITEMS);
    const summary2 = await applyCourses(scope, importId2, db);
    expect(summary2).toEqual({ added: 0, updated: 0, same: 2 });

    const rowsAfter = await db
      .select()
      .from(classes)
      .where(eq(classes.branchId, branchId));
    expect(rowsAfter).toHaveLength(2);
  });

  describe("학생명부", () => {
    let classAId: string;
    let classALabel: string;
    let studentDId: string;

    beforeAll(async () => {
      classALabel = "예비6B 논리반 토 10:00";
      const [classA] = await db
        .insert(classes)
        .values({
          branchId,
          name: "예비6 논리반",
          grade: "초4",
          weekday: 6,
          track: "논리반",
          classdayLabel: classALabel,
        })
        .returning({ id: classes.id });
      classAId = classA!.id;

      // 파일에 없는 학생(건드리면 안 됨)
      const [studentD] = await db
        .insert(students)
        .values({
          branchId,
          name: "최그대로",
          givenName: "그대로",
          grade: "초4",
          status: "enrolled",
        })
        .returning({ id: students.id });
      studentDId = studentD!.id;
      await db.insert(guardians).values({
        studentId: studentDId,
        phone: "01000000099",
        isPrimary: true,
      });
      await db.insert(enrollments).values({
        studentId: studentDId,
        classId: classAId,
        startDate: "2026-01-01",
      });

      // 기존 재원생(퇴반 처리될 대상)
      const [studentB] = await db
        .insert(students)
        .values({
          branchId,
          name: "김재원",
          givenName: "재원",
          grade: "초4",
          status: "enrolled",
        })
        .returning({ id: students.id });
      await db.insert(guardians).values({
        studentId: studentB!.id,
        phone: "01000000001",
        isPrimary: true,
      });
      await db.insert(enrollments).values({
        studentId: studentB!.id,
        classId: classAId,
        startDate: "2026-01-01",
      });
    });

    function rosterRow(overrides: Partial<RosterRow>): RosterRow {
      return {
        name: "",
        school: "가짜초등학교",
        statusRaw: "수강중",
        status: "enrolled",
        guardianPhoneRaw: "",
        guardianPhone: null,
        classKey: classALabel,
        ...overrides,
      };
    }

    it("퇴반 행을 반영하면 학생 상태와 수강이 바뀌고, 새 학생은 추가되고, 파일에 없는 학생은 그대로다", async () => {
      const rows: RosterRow[] = [
        rosterRow({
          name: "김재원",
          statusRaw: "퇴원",
          status: "left",
          guardianPhoneRaw: "010-0000-0001",
          guardianPhone: "01000000001",
        }),
        rosterRow({
          name: "박신규",
          guardianPhoneRaw: "010-0000-0002",
          guardianPhone: "01000000002",
        }),
      ];
      const importId = await createImport("roster", rows);
      const summary = await applyRoster(scope, importId, db);
      expect(summary).toEqual({ added: 1, updated: 1, same: 0, error: 0 });

      const [left] = await db
        .select()
        .from(students)
        .where(eq(students.name, "김재원"));
      expect(left!.status).toBe("left");
      const [leftEnrollment] = await db
        .select()
        .from(enrollments)
        .where(eq(enrollments.studentId, left!.id));
      expect(leftEnrollment!.endDate).not.toBeNull();

      const [added] = await db
        .select()
        .from(students)
        .where(eq(students.name, "박신규"));
      expect(added).toBeDefined();
      expect(added!.grade).toBe("초4");
      expect(added!.status).toBe("enrolled");

      const [untouched] = await db
        .select()
        .from(students)
        .where(eq(students.id, studentDId));
      expect(untouched!.status).toBe("enrolled");

      const [importRow] = await db
        .select()
        .from(rosterImports)
        .where(eq(rosterImports.id, importId));
      expect(importRow!.rows).toBeNull();
      expect(importRow!.status).toBe("applied");
    });

    it("같은 학생 행을 다시 반영하면 그대로로 분류되고 중복되지 않는다", async () => {
      const row = rosterRow({
        name: "박신규",
        guardianPhoneRaw: "010-0000-0002",
        guardianPhone: "01000000002",
      });
      const importId = await createImport("roster", [row]);
      const summary = await applyRoster(scope, importId, db);
      expect(summary).toEqual({ added: 0, updated: 0, same: 1, error: 0 });

      const rows = await db
        .select()
        .from(students)
        .where(eq(students.name, "박신규"));
      expect(rows).toHaveLength(1);
    });

    it("강사는 담당이 아닌 기존 반에 학생명부를 반영할 수 없다", async () => {
      const [teacherStaff] = await db
        .insert(staff)
        .values({
          email: "teacher-forbidden@test.com",
          name: "강사",
          role: "teacher",
          branchId,
        })
        .returning({ id: staff.id });
      const teacherScope: Scope = {
        kind: "teacher",
        staffId: teacherStaff!.id,
        branchId,
        classIds: [],
      };

      const row = rosterRow({
        name: "임미배정",
        guardianPhoneRaw: "010-0000-0030",
        guardianPhone: "01000000030",
      });
      const importId = await createImport("roster", [row]);
      await expect(applyRoster(teacherScope, importId, db)).rejects.toThrow();
    });

    it("강사는 자기 담당이 아닌 반에 있는 기존 학생을 자기 반으로 옮길 수 없다", async () => {
      const [otherClass] = await db
        .insert(classes)
        .values({
          branchId,
          name: "남의반",
          grade: "초4",
          weekday: 6,
          track: "논리반",
          classdayLabel: "남의반 토 10:00",
        })
        .returning({ id: classes.id });

      const [victim] = await db
        .insert(students)
        .values({
          branchId,
          name: "오탈취",
          givenName: "탈취",
          grade: "초4",
          status: "enrolled",
        })
        .returning({ id: students.id });
      await db.insert(guardians).values({
        studentId: victim!.id,
        phone: "01000000050",
        isPrimary: true,
      });
      await db.insert(enrollments).values({
        studentId: victim!.id,
        classId: otherClass!.id,
        startDate: "2026-01-01",
      });

      const [teacherStaff] = await db
        .insert(staff)
        .values({
          email: "teacher-steal@test.com",
          name: "강사",
          role: "teacher",
          branchId,
        })
        .returning({ id: staff.id });
      await db.insert(staffClassAssignments).values({
        staffId: teacherStaff!.id,
        classId: classAId,
      });
      const teacherScope: Scope = {
        kind: "teacher",
        staffId: teacherStaff!.id,
        branchId,
        classIds: [classAId],
      };

      // 강사는 다른 반(otherClass) 학생의 이름+보호자 연락처를 알아내
      // 자기 담당 반(classA)으로 옮기는 행을 자기 파일에 끼워 넣으려 한다
      const row = rosterRow({
        name: "오탈취",
        guardianPhoneRaw: "010-0000-0050",
        guardianPhone: "01000000050",
      });
      const importId = await createImport("roster", [row]);
      await expect(applyRoster(teacherScope, importId, db)).rejects.toThrow();

      const [untouched] = await db
        .select()
        .from(students)
        .where(eq(students.id, victim!.id));
      expect(untouched!.status).toBe("enrolled");
      const [stillEnrolled] = await db
        .select()
        .from(enrollments)
        .where(eq(enrollments.studentId, victim!.id));
      expect(stillEnrolled!.classId).toBe(otherClass!.id);
      expect(stillEnrolled!.endDate).toBeNull();
    });

    it("강사는 자신이 올리지 않은 가져오기를 이어받아 반영할 수 없다", async () => {
      const [teacherStaff] = await db
        .insert(staff)
        .values({
          email: "teacher-notowner@test.com",
          name: "강사",
          role: "teacher",
          branchId,
        })
        .returning({ id: staff.id });
      await db.insert(staffClassAssignments).values({
        staffId: teacherStaff!.id,
        classId: classAId,
      });
      const teacherScope: Scope = {
        kind: "teacher",
        staffId: teacherStaff!.id,
        branchId,
        classIds: [classAId],
      };

      // createImport는 branch_manager(staffId)가 올린 것으로 기록한다
      const row = rosterRow({
        name: "임소유주",
        guardianPhoneRaw: "010-0000-0060",
        guardianPhone: "01000000060",
      });
      const importId = await createImport("roster", [row]);
      await expect(applyRoster(teacherScope, importId, db)).rejects.toThrow();
    });
  });

  describe("강사가 새 반 만들기 ('기본 출석반' 없는 학생명부)", () => {
    async function createNoBaseClassImport(
      teacherStaffId: string,
      rows: RosterRow[],
    ): Promise<string> {
      const [row] = await db
        .insert(rosterImports)
        .values({
          branchId,
          kind: "roster",
          createdBy: teacherStaffId,
          fileName: "no-baseclass.xlsx",
          rows,
          courseSlot: {
            day: "화",
            start: "19:00",
            end: "21:00",
            hasBaseClassColumn: false,
            classChoice: { kind: "new", name: "예비9 독해반", track: "독해반" },
          },
          status: "preview",
        })
        .returning({ id: rosterImports.id });
      return row!.id;
    }

    it("새 반을 만들고 올린 강사를 담당으로 지정하며, 같은 파일을 다시 올려도 반이 하나로 그대로다", async () => {
      const [teacherStaff] = await db
        .insert(staff)
        .values({
          email: "teacher-newclass@test.com",
          name: "강사",
          role: "teacher",
          branchId,
        })
        .returning({ id: staff.id });
      const teacherScope: Scope = {
        kind: "teacher",
        staffId: teacherStaff!.id,
        branchId,
        classIds: [],
      };

      const row = (overrides: Partial<RosterRow>): RosterRow => ({
        name: "",
        school: "가짜초등학교",
        statusRaw: "수강중",
        status: "enrolled",
        guardianPhoneRaw: "",
        guardianPhone: null,
        classKey: " 화 19:00",
        ...overrides,
      });

      const importId1 = await createNoBaseClassImport(teacherStaff!.id, [
        row({
          name: "조새반",
          guardianPhoneRaw: "010-0000-0040",
          guardianPhone: "01000000040",
        }),
      ]);
      const summary1 = await applyRoster(teacherScope, importId1, db);
      expect(summary1).toEqual({ added: 1, updated: 0, same: 0, error: 0 });

      const [createdClass] = await db
        .select()
        .from(classes)
        .where(eq(classes.classdayLabel, "예비9 독해반 화 19:00"));
      expect(createdClass).toBeDefined();
      expect(createdClass!.track).toBe("독해반");

      const assignment = await db
        .select()
        .from(staffClassAssignments)
        .where(
          and(
            eq(staffClassAssignments.staffId, teacherStaff!.id),
            eq(staffClassAssignments.classId, createdClass!.id),
          ),
        );
      expect(assignment).toHaveLength(1);

      const importId2 = await createNoBaseClassImport(teacherStaff!.id, [
        row({
          name: "조새반",
          guardianPhoneRaw: "010-0000-0040",
          guardianPhone: "01000000040",
        }),
      ]);
      const summary2 = await applyRoster(teacherScope, importId2, db);
      expect(summary2).toEqual({ added: 0, updated: 0, same: 1, error: 0 });

      const classRows = await db
        .select()
        .from(classes)
        .where(eq(classes.classdayLabel, "예비9 독해반 화 19:00"));
      expect(classRows).toHaveLength(1);
    });
  });
});
