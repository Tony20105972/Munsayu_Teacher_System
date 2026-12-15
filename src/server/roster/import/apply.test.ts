import { eq } from "drizzle-orm";
import { describe, expect, it, beforeAll, afterAll } from "vitest";
import { createTestDb } from "@/server/db/test-db";
import {
  branches,
  classes,
  enrollments,
  guardians,
  rosterImports,
  staff,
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
  });
});
