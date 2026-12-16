import { readFile } from "node:fs/promises";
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
  staffClassAssignments,
  students,
} from "@/server/db/schema";
import type { Scope } from "@/server/auth/types";
import type { RosterRow } from "./roster";
import {
  cancelImport,
  confirmRosterClassChoice,
  confirmRosterSlot,
  getImportPreview,
  previewImport,
} from "./preview";

describe("previewImport (과정 현황, 기본 출석반 있는 학생명부)", () => {
  let db: Awaited<ReturnType<typeof createTestDb>>["db"];
  let close: () => Promise<void>;
  let branchId: string;
  let scope: Scope;
  let coursesBuffer: Buffer;
  let rosterBuffer: Buffer;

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
    scope = { kind: "branch", staffId: inserted!.id, branchId };

    coursesBuffer = await readFile(
      "fixtures/classday/classday-courses.sample.xlsx",
    );
    rosterBuffer = await readFile(
      "fixtures/classday/classday-roster-sat-10_00-13_00.sample.xlsx",
    );
  });

  afterAll(async () => {
    await close();
  });

  it("과정 현황을 올리면 미리보기가 모두 추가로 나오고, 반영 전이라 반 테이블은 그대로다", async () => {
    const result = await previewImport(
      scope,
      { fileName: "courses.xlsx", buffer: coursesBuffer },
      db,
    );
    expect(result.kind).toBe("courses");
    if (result.kind !== "courses") throw new Error("courses가 아님");
    expect(result.classification.length).toBeGreaterThan(0);
    expect(result.classification.every((entry) => entry.kind === "add")).toBe(
      true,
    );

    const [row] = await db
      .select()
      .from(rosterImports)
      .where(eq(rosterImports.id, result.importId));
    expect(row!.status).toBe("preview");
    expect(row!.rows).not.toBeNull();

    const again = await getImportPreview(scope, result.importId, db);
    expect(again.kind).toBe("courses");
    if (again.kind === "courses") {
      expect(again.classification).toHaveLength(result.classification.length);
    }

    await cancelImport(scope, result.importId, db);
    const [cancelled] = await db
      .select()
      .from(rosterImports)
      .where(eq(rosterImports.id, result.importId));
    expect(cancelled!.status).toBe("cancelled");
    expect(cancelled!.rows).toBeNull();
  });

  it("강사가 과정 현황을 올리면 거부한다", async () => {
    const [teacherStaff] = await db
      .insert(staff)
      .values({
        email: "teacher-courses@test.com",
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

    await expect(
      previewImport(
        teacherScope,
        { fileName: "courses.xlsx", buffer: coursesBuffer },
        db,
      ),
    ).rejects.toThrow(/과정 현황은 관리자만/);
  });

  it("학생명부(기본 출석반 있음)는 항상 시간대 확인 단계를 거친다", async () => {
    const result = await previewImport(
      scope,
      {
        fileName: "토요일10_0013_00_학생명부.xlsx",
        buffer: rosterBuffer,
      },
      db,
    );
    expect(result.kind).toBe("roster");
    if (result.kind !== "roster" || result.stage !== "needsSlot") {
      throw new Error("needsSlot이어야 한다");
    }
    expect(result.prefill).toEqual({ day: "토", start: "10:00", end: "13:00" });

    const confirmed = await confirmRosterSlot(
      scope,
      result.importId,
      { day: "토", start: "10:00", end: "13:00" },
      db,
    );
    expect(confirmed.kind).toBe("roster");
    if (confirmed.kind !== "roster" || confirmed.stage !== "ready") {
      throw new Error("ready여야 한다");
    }
    expect(confirmed.classification.length).toBeGreaterThan(0);

    const after = await getImportPreview(scope, result.importId, db);
    if (after.kind === "roster" && after.stage === "ready") {
      expect(after.classification.length).toBe(confirmed.classification.length);
    } else {
      throw new Error("ready여야 한다");
    }
  });

  it("시간대 확인 전에는 학생 본인 전화번호, 메모 열이 들어있지 않은 열만 보관한다", async () => {
    const result = await previewImport(
      scope,
      { fileName: "토요일10_0013_00_학생명부.xlsx", buffer: rosterBuffer },
      db,
    );
    if (result.kind !== "roster" || result.stage !== "needsSlot") {
      throw new Error("needsSlot이어야 한다");
    }

    const [row] = await db
      .select()
      .from(rosterImports)
      .where(eq(rosterImports.id, result.importId));
    const mapping = row!.mapping as {
      parsedRows: Record<string, string>[];
    };
    expect(mapping.parsedRows.length).toBeGreaterThan(0);
    for (const parsedRow of mapping.parsedRows) {
      expect(Object.keys(parsedRow).sort()).toEqual(
        ["기본 출석반", "보호자 HP", "상태", "이름", "학교"].sort(),
      );
      expect(parsedRow).not.toHaveProperty("학생 HP");
      expect(parsedRow).not.toHaveProperty("과정 메모");
      expect(parsedRow).not.toHaveProperty("학생 메모");
    }
  });

  it("파일 이름의 시작-끝 시간 사이에 '-'가 있어도 미리 채운다", async () => {
    const dashBuffer = await readFile(
      "fixtures/classday/classday-roster-sat-10_00-13_00-dash.sample.xlsx",
    );
    const result = await previewImport(
      scope,
      {
        fileName: "토요일10_00-13_00_학생명부.xlsx",
        buffer: dashBuffer,
      },
      db,
    );
    if (result.kind !== "roster" || result.stage !== "needsSlot") {
      throw new Error("needsSlot이어야 한다");
    }
    expect(result.prefill).toEqual({ day: "토", start: "10:00", end: "13:00" });
  });

  it("파일 이름에서 시간대를 못 읽어도 미리 채우기 없이 같은 확인 단계로 간다", async () => {
    const result = await previewImport(
      scope,
      { fileName: "이름없음.xlsx", buffer: rosterBuffer },
      db,
    );
    if (result.kind !== "roster" || result.stage !== "needsSlot") {
      throw new Error("needsSlot이어야 한다");
    }
    expect(result.prefill).toBeNull();
  });

  describe("기본 출석반 열이 없는 학생명부", () => {
    let noBaseClassBuffer: Buffer;
    let classAId: string;

    beforeAll(async () => {
      noBaseClassBuffer = await readFile(
        "fixtures/classday/classday-roster-no-baseclass.sample.xlsx",
      );
      const [classA] = await db
        .insert(classes)
        .values({
          branchId,
          name: "예비7 논리반",
          grade: "초4",
          weekday: 6,
          startTime: "11:00",
          endTime: "14:00",
          track: "논리반",
          classdayLabel: "예비7 논리반 토 11:00",
        })
        .returning({ id: classes.id });
      classAId = classA!.id;
    });

    it("기존 반을 고르면 그 반으로 모두 분류된다", async () => {
      const started = await previewImport(
        scope,
        { fileName: "학생명부.xlsx", buffer: noBaseClassBuffer },
        db,
      );
      if (started.kind !== "roster" || started.stage !== "needsSlot") {
        throw new Error("needsSlot이어야 한다");
      }

      const afterSlot = await confirmRosterSlot(
        scope,
        started.importId,
        { day: "토", start: "11:00", end: "14:00" },
        db,
      );
      if (
        afterSlot.kind !== "roster" ||
        afterSlot.stage !== "needsClassChoice"
      ) {
        throw new Error("needsClassChoice여야 한다");
      }
      expect(afterSlot.candidates.map((c) => c.id)).toContain(classAId);

      const ready = await confirmRosterClassChoice(
        scope,
        started.importId,
        { kind: "existing", classId: classAId },
        db,
      );
      if (ready.kind !== "roster" || ready.stage !== "ready") {
        throw new Error("ready여야 한다");
      }
      expect(ready.classification.length).toBeGreaterThan(0);
      for (const entry of ready.classification) {
        if (entry.kind !== "error") {
          expect(entry.classId).toBe(classAId);
        }
      }
    });

    it("새 반 이름을 입력하면 미리보기에서도 새 반으로 묶인다", async () => {
      const started = await previewImport(
        scope,
        { fileName: "학생명부.xlsx", buffer: noBaseClassBuffer },
        db,
      );
      if (started.kind !== "roster" || started.stage !== "needsSlot") {
        throw new Error("needsSlot이어야 한다");
      }
      await confirmRosterSlot(
        scope,
        started.importId,
        { day: "토", start: "15:00", end: "18:00" },
        db,
      );

      const ready = await confirmRosterClassChoice(
        scope,
        started.importId,
        { kind: "new", name: "예비8 독해반", track: "독해반" },
        db,
      );
      if (ready.kind !== "roster" || ready.stage !== "ready") {
        throw new Error("ready여야 한다");
      }
      const classIds = new Set(
        ready.classification
          .filter((entry) => entry.kind !== "error")
          .map((entry) => entry.classId),
      );
      expect(classIds.size).toBe(1);
    });
  });

  describe("권한", () => {
    it("다른 지점 가져오기는 404", async () => {
      const [otherBranch] = await db
        .insert(branches)
        .values({ name: "분당점" })
        .returning({ id: branches.id });
      const [otherManager] = await db
        .insert(staff)
        .values({
          email: "other-manager@test.com",
          name: "분당실장",
          role: "branch_manager",
          branchId: otherBranch!.id,
        })
        .returning({ id: staff.id });
      const otherScope: Scope = {
        kind: "branch",
        staffId: otherManager!.id,
        branchId: otherBranch!.id,
      };

      const started = await previewImport(
        scope,
        { fileName: "courses.xlsx", buffer: coursesBuffer },
        db,
      );
      await expect(
        getImportPreview(otherScope, started.importId, db),
      ).rejects.toThrow();
    });

    it("강사는 자기 담당 반이 아닌 기존 반은 반 선택 후보에서 보이지 않는다", async () => {
      const [teacherStaff] = await db
        .insert(staff)
        .values({
          email: "teacher-candidates@test.com",
          name: "강사",
          role: "teacher",
          branchId,
        })
        .returning({ id: staff.id });
      const [assignedClass] = await db
        .insert(classes)
        .values({
          branchId,
          name: "담당반",
          grade: "초4",
          weekday: 1,
          startTime: "09:00",
          endTime: "11:00",
          track: "논리반",
          classdayLabel: "담당반 월 09:00",
        })
        .returning({ id: classes.id });
      await db.insert(classes).values({
        branchId,
        name: "남의반",
        grade: "초4",
        weekday: 1,
        startTime: "09:00",
        endTime: "11:00",
        track: "논리반",
        classdayLabel: "남의반 월 09:00",
      });
      await db.insert(staffClassAssignments).values({
        staffId: teacherStaff!.id,
        classId: assignedClass!.id,
      });
      const teacherScope: Scope = {
        kind: "teacher",
        staffId: teacherStaff!.id,
        branchId,
        classIds: [assignedClass!.id],
      };

      const noBaseClassBuffer = await readFile(
        "fixtures/classday/classday-roster-no-baseclass.sample.xlsx",
      );
      const started = await previewImport(
        teacherScope,
        { fileName: "학생명부.xlsx", buffer: noBaseClassBuffer },
        db,
      );
      if (started.kind !== "roster" || started.stage !== "needsSlot") {
        throw new Error("needsSlot이어야 한다");
      }
      const afterSlot = await confirmRosterSlot(
        teacherScope,
        started.importId,
        { day: "월", start: "09:00", end: "11:00" },
        db,
      );
      if (
        afterSlot.kind !== "roster" ||
        afterSlot.stage !== "needsClassChoice"
      ) {
        throw new Error("needsClassChoice여야 한다");
      }
      const ids = afterSlot.candidates.map((c) => c.id);
      expect(ids).toContain(assignedClass!.id);
      expect(ids).toHaveLength(1);
    });

    it("다른 강사가 올린 가져오기는 이어받을 수 없다", async () => {
      const [teacherStaff] = await db
        .insert(staff)
        .values({
          email: "teacher-notowner-preview@test.com",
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

      const started = await previewImport(
        scope,
        { fileName: "courses.xlsx", buffer: coursesBuffer },
        db,
      );
      await expect(
        getImportPreview(teacherScope, started.importId, db),
      ).rejects.toThrow();
    });

    it("강사는 다른 반 소속 기존 학생과 매칭되는 행을 미리보기에서 오류로만 본다", async () => {
      const [otherClass] = await db
        .insert(classes)
        .values({
          branchId,
          name: "분석대상반",
          grade: "초4",
          weekday: 6,
          track: "논리반",
          classdayLabel: "분석대상반 토 10:00",
        })
        .returning({ id: classes.id });
      const [victim] = await db
        .insert(students)
        .values({
          branchId,
          name: "강염탐",
          givenName: "염탐",
          grade: "초4",
          school: "가짜초등학교",
          status: "enrolled",
        })
        .returning({ id: students.id });
      await db.insert(guardians).values({
        studentId: victim!.id,
        phone: "01000000070",
        isPrimary: true,
      });
      await db.insert(enrollments).values({
        studentId: victim!.id,
        classId: otherClass!.id,
        startDate: "2026-01-01",
      });

      const [teacherClass] = await db
        .insert(classes)
        .values({
          branchId,
          name: "강사반",
          grade: "초4",
          weekday: 6,
          track: "논리반",
          classdayLabel: "강사반 토 10:00",
        })
        .returning({ id: classes.id });
      const [teacherStaff] = await db
        .insert(staff)
        .values({
          email: "teacher-oracle@test.com",
          name: "강사",
          role: "teacher",
          branchId,
        })
        .returning({ id: staff.id });
      await db.insert(staffClassAssignments).values({
        staffId: teacherStaff!.id,
        classId: teacherClass!.id,
      });
      const teacherScope: Scope = {
        kind: "teacher",
        staffId: teacherStaff!.id,
        branchId,
        classIds: [teacherClass!.id],
      };

      const row: RosterRow = {
        name: "강염탐",
        school: "가짜초등학교",
        statusRaw: "수강중",
        status: "enrolled",
        guardianPhoneRaw: "010-0000-0070",
        guardianPhone: "01000000070",
        classKey: "강사반 토 10:00",
      };
      const [importRow] = await db
        .insert(rosterImports)
        .values({
          branchId,
          kind: "roster",
          createdBy: teacherStaff!.id,
          fileName: "강사반.xlsx",
          rows: [row],
          courseSlot: {
            day: "토",
            start: "10:00",
            end: "13:00",
            hasBaseClassColumn: true,
          },
          status: "preview",
        })
        .returning({ id: rosterImports.id });

      const preview = await getImportPreview(teacherScope, importRow!.id, db);
      if (preview.kind !== "roster" || preview.stage !== "ready") {
        throw new Error("ready여야 한다");
      }
      expect(preview.classification).toEqual([
        { kind: "error", row, reason: "다른 반 소속 학생" },
      ]);
    });
  });
});
