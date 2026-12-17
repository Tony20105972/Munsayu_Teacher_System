import { and, eq } from "drizzle-orm";
import { describe, expect, it, beforeAll, afterAll, vi } from "vitest";
import { createTestDb } from "@/server/db/test-db";
import {
  branches,
  classes,
  classWeeks,
  enrollments,
  guardians,
  rosterImports,
  staff,
  staffClassAssignments,
  students,
} from "@/server/db/schema";
import type { Scope } from "@/server/auth/types";
import { getFeedbackBoardBase } from "@/server/feedback/board";
import { getWeekBoard } from "@/server/lessons/queries";
import { applyRoster } from "./apply";
import type { ClassChoice } from "./preview";
import type { ExtractedRow } from "./roster";

describe("applyRoster", () => {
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

  function row(overrides: Partial<ExtractedRow>): ExtractedRow {
    return {
      sheetName: "Sheet1",
      name: "",
      guardianPhoneRaw: "",
      guardianPhone: null,
      ...overrides,
    };
  }

  async function createImport(
    createdBy: string,
    rows: ExtractedRow[],
    choice: ClassChoice,
  ): Promise<string> {
    const [inserted] = await db
      .insert(rosterImports)
      .values({
        branchId,
        kind: "roster",
        createdBy,
        fileName: "test.xlsx",
        rows,
        courseSlot: choice,
        status: "preview",
      })
      .returning({ id: rosterImports.id });
    return inserted!.id;
  }

  describe("기존 반에 반영", () => {
    let classAId: string;
    let studentDId: string;

    beforeAll(async () => {
      const [classA] = await db
        .insert(classes)
        .values({
          branchId,
          name: "예비6 논리반",
          grade: "초4",
          weekday: 6,
          track: "논리반",
        })
        .returning({ id: classes.id });
      classAId = classA!.id;

      // 파일에 없는 기존 학생(건드리면 안 됨)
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
    });

    it("새 학생은 반 학년을 그대로 받아 추가되고, 파일에 없는 학생은 그대로다", async () => {
      const rows = [
        row({
          name: "박신규",
          guardianPhoneRaw: "010-0000-0002",
          guardianPhone: "01000000002",
        }),
      ];
      const importId = await createImport(staffId, rows, {
        kind: "existing",
        classId: classAId,
      });
      const summary = await applyRoster(scope, importId, db);
      expect(summary).toEqual({ added: 1, same: 0 });

      const [added] = await db
        .select()
        .from(students)
        .where(eq(students.name, "박신규"));
      expect(added!.grade).toBe("초4");
      const [guardian] = await db
        .select()
        .from(guardians)
        .where(eq(guardians.studentId, added!.id));
      expect(guardian!.phone).toBe("01000000002");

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

    it("같은 학생을 같은 반에 다시 올리면 그대로로 처리되고 중복되지 않는다", async () => {
      const rows = [
        row({
          name: "박신규",
          guardianPhoneRaw: "010-0000-0002",
          guardianPhone: "01000000002",
        }),
      ];
      const importId = await createImport(staffId, rows, {
        kind: "existing",
        classId: classAId,
      });
      const summary = await applyRoster(scope, importId, db);
      expect(summary).toEqual({ added: 0, same: 1 });

      const matched = await db
        .select()
        .from(students)
        .where(eq(students.name, "박신규"));
      expect(matched).toHaveLength(1);
    });

    it("전화번호가 없는 행도 이름만으로 추가된다(보호자 레코드 없음)", async () => {
      const rows = [row({ name: "이이름만" })];
      const importId = await createImport(staffId, rows, {
        kind: "existing",
        classId: classAId,
      });
      const summary = await applyRoster(scope, importId, db);
      expect(summary).toEqual({ added: 1, same: 0 });

      const [added] = await db
        .select()
        .from(students)
        .where(eq(students.name, "이이름만"));
      expect(added).toBeDefined();
      const guardianRows = await db
        .select()
        .from(guardians)
        .where(eq(guardians.studentId, added!.id));
      expect(guardianRows).toHaveLength(0);
    });

    it("다른 반에 있던 기존 학생을 올리면 새 수강만 생기고(학생 그대로), 기존 수강도 남는다", async () => {
      const [classB] = await db
        .insert(classes)
        .values({
          branchId,
          name: "예비7 독해반",
          grade: "초5",
          weekday: 1,
          track: "독해반",
        })
        .returning({ id: classes.id });

      const rows = [
        row({
          name: "박신규",
          guardianPhoneRaw: "010-0000-0002",
          guardianPhone: "01000000002",
        }),
      ];
      const importId = await createImport(staffId, rows, {
        kind: "existing",
        classId: classB!.id,
      });
      const summary = await applyRoster(scope, importId, db);
      expect(summary).toEqual({ added: 1, same: 0 });

      const matched = await db
        .select()
        .from(students)
        .where(eq(students.name, "박신규"));
      expect(matched).toHaveLength(1); // 학생은 새로 만들지 않는다
      const enrollmentRows = await db
        .select()
        .from(enrollments)
        .where(eq(enrollments.studentId, matched[0]!.id));
      expect(enrollmentRows.length).toBeGreaterThanOrEqual(2); // 기존 반 + 새 반
      expect(enrollmentRows.every((e) => e.endDate === null)).toBe(true);
    });

    it("강사는 다른 강사 반 소속 학생을 자기 반에 끼워 넣을 수 없다(blocked, 추가되지 않음)", async () => {
      const [classD] = await db
        .insert(classes)
        .values({
          branchId,
          name: "다른 강사 반",
          grade: "초3",
          weekday: 2,
          track: "논리반",
        })
        .returning({ id: classes.id });
      const [otherStudent] = await db
        .insert(students)
        .values({
          branchId,
          name: "타강사학생",
          givenName: "학생",
          grade: "초3",
          status: "enrolled",
        })
        .returning({ id: students.id });
      await db.insert(guardians).values({
        studentId: otherStudent!.id,
        phone: "01000000070",
        isPrimary: true,
      });
      await db.insert(enrollments).values({
        studentId: otherStudent!.id,
        classId: classD!.id,
        startDate: "2026-01-01",
      });

      const [teacherStaff] = await db
        .insert(staff)
        .values({
          email: "teacher-blocked@test.com",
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

      const rows = [
        row({
          name: "타강사학생",
          guardianPhoneRaw: "010-0000-0070",
          guardianPhone: "01000000070",
        }),
      ];
      const importId = await createImport(teacherStaff!.id, rows, {
        kind: "existing",
        classId: classAId,
      });
      const summary = await applyRoster(teacherScope, importId, db);
      expect(summary).toEqual({ added: 0, same: 0 });

      const enrollmentRows = await db
        .select()
        .from(enrollments)
        .where(eq(enrollments.studentId, otherStudent!.id));
      expect(enrollmentRows).toHaveLength(1);
      expect(enrollmentRows[0]!.classId).toBe(classD!.id);
    });

    it("강사는 담당이 아닌 기존 반에 반영할 수 없다", async () => {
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
      const rows = [
        row({
          name: "임미배정",
          guardianPhoneRaw: "010-0000-0030",
          guardianPhone: "01000000030",
        }),
      ];
      const importId = await createImport(teacherStaff!.id, rows, {
        kind: "existing",
        classId: classAId,
      });
      await expect(applyRoster(teacherScope, importId, db)).rejects.toThrow();
    });

    it("강사는 자신이 올리지 않은 가져오기를 반영할 수 없다", async () => {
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
      const rows = [
        row({
          name: "임소유주",
          guardianPhoneRaw: "010-0000-0060",
          guardianPhone: "01000000060",
        }),
      ];
      const importId = await createImport(staffId, rows, {
        kind: "existing",
        classId: classAId,
      });
      await expect(applyRoster(teacherScope, importId, db)).rejects.toThrow();
    });

    it("이미 반영된 가져오기를 다시 반영할 수 없다", async () => {
      const rows = [
        row({
          name: "두번반영",
          guardianPhoneRaw: "010-0000-0080",
          guardianPhone: "01000000080",
        }),
      ];
      const importId = await createImport(staffId, rows, {
        kind: "existing",
        classId: classAId,
      });
      await applyRoster(scope, importId, db);
      await expect(applyRoster(scope, importId, db)).rejects.toThrow(
        /이미 반영되었거나 취소/,
      );
    });
  });

  describe("새 반 만들기", () => {
    it("새 반을 만들고 올린 강사를 담당으로 지정한다(기본값: 학년 빈 값, 월요일, 독해반)", async () => {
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

      const rows = [
        row({
          name: "조새반",
          guardianPhoneRaw: "010-0000-0040",
          guardianPhone: "01000000040",
        }),
      ];
      const importId = await createImport(teacherStaff!.id, rows, {
        kind: "new",
        name: "예비9 독해반",
      });
      const summary = await applyRoster(teacherScope, importId, db);
      expect(summary).toEqual({ added: 1, same: 0 });

      const [createdClass] = await db
        .select()
        .from(classes)
        .where(eq(classes.name, "예비9 독해반"));
      expect(createdClass).toBeDefined();
      expect(createdClass!.grade).toBe("");
      expect(createdClass!.weekday).toBe(0);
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

      const [added] = await db
        .select()
        .from(students)
        .where(eq(students.name, "조새반"));
      expect(added!.grade).toBe(""); // 새 반의 학년(빈 값)을 그대로 받는다
    });
  });

  describe("수강 시작일 기본값(그 반의 가장 최근 수업일)", () => {
    afterAll(() => {
      vi.useRealTimers();
    });

    it("목요일에 올린 학생이 지난 토요일 수업 기록과 주간 피드백 목록에 보인다", async () => {
      const [classSat] = await db
        .insert(classes)
        .values({
          branchId,
          name: "목요업로드 토요일반",
          grade: "초4",
          weekday: 6,
          track: "논리반",
        })
        .returning({ id: classes.id });

      const rows = [
        row({
          name: "목요업로드",
          guardianPhoneRaw: "010-0000-0095",
          guardianPhone: "01000000095",
        }),
      ];
      const importId = await createImport(staffId, rows, {
        kind: "existing",
        classId: classSat!.id,
      });

      vi.useFakeTimers();
      vi.setSystemTime(new Date("2026-03-05T04:00:00Z")); // 서울 기준 목요일
      try {
        const summary = await applyRoster(scope, importId, db);
        expect(summary).toEqual({ added: 1, same: 0 });
      } finally {
        vi.useRealTimers();
      }

      const [added] = await db
        .select()
        .from(students)
        .where(eq(students.name, "목요업로드"));
      const [enrollment] = await db
        .select()
        .from(enrollments)
        .where(eq(enrollments.studentId, added!.id));
      expect(enrollment!.startDate).toBe("2026-02-28"); // 지난 토요일

      const [week] = await db
        .insert(classWeeks)
        .values({
          classId: classSat!.id,
          date: "2026-02-28",
          topic: "주장과 근거",
        })
        .returning({ id: classWeeks.id });

      const weekBoard = await getWeekBoard(scope, week!.id, db);
      expect(weekBoard.students.map((s) => s.id)).toContain(added!.id);

      const feedbackBoard = await getFeedbackBoardBase(scope, week!.id, db);
      expect(feedbackBoard.students.map((s) => s.id)).toContain(added!.id);
    });

    it("수강 시작일을 지정하면 기본값 대신 그 값을 쓴다", async () => {
      const [classSat] = await db
        .insert(classes)
        .values({
          branchId,
          name: "시작일지정 토요일반",
          grade: "초4",
          weekday: 6,
          track: "논리반",
        })
        .returning({ id: classes.id });

      const rows = [
        row({
          name: "시작일지정",
          guardianPhoneRaw: "010-0000-0096",
          guardianPhone: "01000000096",
        }),
      ];
      const importId = await createImport(staffId, rows, {
        kind: "existing",
        classId: classSat!.id,
      });

      await applyRoster(scope, importId, db, { 0: "2026-01-10" });

      const [added] = await db
        .select()
        .from(students)
        .where(eq(students.name, "시작일지정"));
      const [enrollment] = await db
        .select()
        .from(enrollments)
        .where(eq(enrollments.studentId, added!.id));
      expect(enrollment!.startDate).toBe("2026-01-10");
    });

    it("이미 같은 반에 있는 학생을 다시 올려도 기존 수강 시작일은 바뀌지 않는다", async () => {
      const [classSat] = await db
        .insert(classes)
        .values({
          branchId,
          name: "그대로 토요일반",
          grade: "초4",
          weekday: 6,
          track: "논리반",
        })
        .returning({ id: classes.id });

      const rows = [
        row({
          name: "원래있던학생",
          guardianPhoneRaw: "010-0000-0097",
          guardianPhone: "01000000097",
        }),
      ];
      const firstImportId = await createImport(staffId, rows, {
        kind: "existing",
        classId: classSat!.id,
      });
      await applyRoster(scope, firstImportId, db, { 0: "2026-01-01" });

      const secondImportId = await createImport(staffId, rows, {
        kind: "existing",
        classId: classSat!.id,
      });
      vi.useFakeTimers();
      vi.setSystemTime(new Date("2026-03-05T04:00:00Z"));
      try {
        const summary = await applyRoster(scope, secondImportId, db);
        expect(summary).toEqual({ added: 0, same: 1 });
      } finally {
        vi.useRealTimers();
      }

      const [added] = await db
        .select()
        .from(students)
        .where(eq(students.name, "원래있던학생"));
      const [enrollment] = await db
        .select()
        .from(enrollments)
        .where(eq(enrollments.studentId, added!.id));
      expect(enrollment!.startDate).toBe("2026-01-01"); // 바뀌지 않음
    });
  });
});
