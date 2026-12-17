import { readFile } from "node:fs/promises";
import { eq } from "drizzle-orm";
import { describe, expect, it, beforeAll, afterAll, vi } from "vitest";
import * as XLSX from "xlsx";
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
import {
  cancelImport,
  confirmClass,
  confirmColumns,
  getImportPreview,
  previewImport,
} from "./preview";

function xlsxBuffer(rows: (string | number)[][]): Buffer {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), "Sheet1");
  return XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
}

describe("previewImport 단계 흐름", () => {
  let db: Awaited<ReturnType<typeof createTestDb>>["db"];
  let close: () => Promise<void>;
  let branchId: string;
  let staffId: string;
  let scope: Scope;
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
    staffId = inserted!.id;
    scope = { kind: "branch", staffId, branchId };

    rosterBuffer = await readFile("fixtures/roster/title-row.sample.xlsx");
  });

  afterAll(async () => {
    await close();
  });

  it("자동으로 열을 찾으면 열 선택 없이 바로 반 선택 단계로 간다", async () => {
    const result = await previewImport(
      scope,
      { fileName: "명단.xlsx", buffer: rosterBuffer },
      db,
    );
    expect(result.stage).toBe("class");

    const [row] = await db
      .select()
      .from(rosterImports)
      .where(eq(rosterImports.id, result.importId));
    expect(row!.status).toBe("preview");
    expect(row!.mapping).toBeNull();
    expect(row!.rows).not.toBeNull();

    await cancelImport(scope, result.importId, db);
    const [cancelled] = await db
      .select()
      .from(rosterImports)
      .where(eq(rosterImports.id, result.importId));
    expect(cancelled!.status).toBe("cancelled");
    expect(cancelled!.rows).toBeNull();
  });

  it("이름 열을 전혀 못 찾으면 오류를 던진다", async () => {
    const buffer = xlsxBuffer([["메모 내용"], ["버릴 시트 메모"]]);
    await expect(
      previewImport(scope, { fileName: "garbage.xlsx", buffer }, db),
    ).rejects.toThrow(/이름 열을 찾지 못했습니다/);
  });

  it("이름/전화 후보가 모호하면 columns 단계를 거친 뒤 반 선택으로 간다", async () => {
    const buffer = xlsxBuffer([
      ["학생", "성명", "전화번호"],
      ["김철수", "김철수", "010-0000-0011"],
    ]);
    const started = await previewImport(
      scope,
      { fileName: "ambiguous.xlsx", buffer },
      db,
    );
    expect(started.stage).toBe("columns");
    if (started.stage !== "columns") throw new Error("columns여야 한다");
    expect(started.sheets[0]!.nameOptions.map((o) => o.index).sort()).toEqual([
      0, 1,
    ]);

    const afterColumns = await confirmColumns(
      scope,
      started.importId,
      [{ sheetIndex: 0, nameColumn: 1, phoneColumn: 2 }],
      db,
    );
    expect(afterColumns.stage).toBe("class");

    const [row] = await db
      .select()
      .from(rosterImports)
      .where(eq(rosterImports.id, started.importId));
    expect(row!.mapping).toBeNull();
  });

  it("전화번호가 가려져 있어 이름은 자동으로 정하고 전화 열만 고르게 한다", async () => {
    const buffer = xlsxBuffer([
      ["이름", "보호자 HP"],
      ["김철수", "010-****-0011"],
      ["박영희", "010-****-0022"],
    ]);
    const started = await previewImport(
      scope,
      { fileName: "masked.xlsx", buffer },
      db,
    );
    expect(started.stage).toBe("columns");
    if (started.stage !== "columns") throw new Error("columns여야 한다");
    const sheet = started.sheets[0]!;
    expect(sheet.nameOptions.map((o) => o.index)).toEqual([0]);
    expect(sheet.phoneOptions.map((o) => o.index).sort()).toEqual([0, 1]);
    expect(sheet.phoneDiagnostic).toEqual({
      masked: true,
      message:
        "이 파일은 전화번호가 가려져 있습니다. 클래스데이에서 번호 전체가 보이게 내려받아 주세요.",
    });

    const afterColumns = await confirmColumns(
      scope,
      started.importId,
      [{ sheetIndex: 0, nameColumn: 0, phoneColumn: 1 }],
      db,
    );
    expect(afterColumns.stage).toBe("class");

    const [row] = await db
      .select()
      .from(rosterImports)
      .where(eq(rosterImports.id, started.importId));
    expect(row!.mapping).toBeNull();
    const rows = row!.rows as Array<{
      name: string;
      guardianPhone: string | null;
    }>;
    expect(rows.map((r) => r.name)).toEqual(["김철수", "박영희"]);
    expect(rows.every((r) => r.guardianPhone === null)).toBe(true);
  });

  it("반 선택 단계에서 반영 결과를 보면 추가/그대로/확인 필요로 나온다", async () => {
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

    const buffer = xlsxBuffer([
      ["이름", "전화번호"],
      ["확인필요", ""],
      ["새학생", "010-0000-0021"],
    ]);
    const started = await previewImport(
      scope,
      { fileName: "ready.xlsx", buffer },
      db,
    );
    expect(started.stage).toBe("class");
    if (started.stage !== "class") throw new Error("class여야 한다");
    expect(started.candidates.map((c) => c.id)).toContain(classA!.id);

    const ready = await confirmClass(
      scope,
      started.importId,
      { kind: "existing", classId: classA!.id },
      db,
    );
    expect(ready.stage).toBe("ready");
    if (ready.stage !== "ready") throw new Error("ready여야 한다");
    const kinds = ready.rows.map((r) => r.kind).sort();
    expect(kinds).toEqual(["add", "confirm"]);
    expect(ready.defaultStartDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);

    const again = await getImportPreview(scope, started.importId, db);
    expect(again.stage).toBe("ready");
  });

  describe("수강 시작일 기본값", () => {
    const THURSDAY = new Date("2026-03-05T04:00:00Z"); // 서울 기준 목요일

    afterAll(() => {
      vi.useRealTimers();
    });

    it("기존 반(토요일)이면 지난 토요일을 기본값으로 둔다", async () => {
      const [classSat] = await db
        .insert(classes)
        .values({
          branchId,
          name: "토요일반",
          grade: "초4",
          weekday: 6,
          track: "논리반",
        })
        .returning({ id: classes.id });

      const buffer = xlsxBuffer([
        ["이름", "전화번호"],
        ["토요학생", "010-0000-0091"],
      ]);
      const started = await previewImport(
        scope,
        { fileName: "토요일반.xlsx", buffer },
        db,
      );
      if (started.stage !== "class") throw new Error("class여야 한다");

      vi.useFakeTimers();
      vi.setSystemTime(THURSDAY);
      try {
        const ready = await confirmClass(
          scope,
          started.importId,
          { kind: "existing", classId: classSat!.id },
          db,
        );
        if (ready.stage !== "ready") throw new Error("ready여야 한다");
        expect(ready.defaultStartDate).toBe("2026-02-28");
      } finally {
        vi.useRealTimers();
      }
    });

    it("새 반이면 요일을 모르니 오늘에서 7일 전을 기본값으로 둔다", async () => {
      const buffer = xlsxBuffer([
        ["이름", "전화번호"],
        ["새반학생", "010-0000-0092"],
      ]);
      const started = await previewImport(
        scope,
        { fileName: "새반.xlsx", buffer },
        db,
      );
      if (started.stage !== "class") throw new Error("class여야 한다");

      vi.useFakeTimers();
      vi.setSystemTime(THURSDAY);
      try {
        const ready = await confirmClass(
          scope,
          started.importId,
          { kind: "new", name: "새로 만드는 반" },
          db,
        );
        if (ready.stage !== "ready") throw new Error("ready여야 한다");
        expect(ready.defaultStartDate).toBe("2026-02-26");
      } finally {
        vi.useRealTimers();
      }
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
        { fileName: "명단.xlsx", buffer: rosterBuffer },
        db,
      );
      await expect(
        getImportPreview(otherScope, started.importId, db),
      ).rejects.toThrow();
    });

    it("강사는 자기 담당 반만 반 선택 후보로 본다", async () => {
      const [assignedClass] = await db
        .insert(classes)
        .values({
          branchId,
          name: "담당반",
          grade: "초4",
          weekday: 1,
          track: "논리반",
        })
        .returning({ id: classes.id });
      await db.insert(classes).values({
        branchId,
        name: "남의반",
        grade: "초4",
        weekday: 1,
        track: "논리반",
      });
      const [teacherStaff] = await db
        .insert(staff)
        .values({
          email: "teacher-candidates@test.com",
          name: "강사",
          role: "teacher",
          branchId,
        })
        .returning({ id: staff.id });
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

      const started = await previewImport(
        teacherScope,
        { fileName: "명단.xlsx", buffer: rosterBuffer },
        db,
      );
      expect(started.stage).toBe("class");
      if (started.stage !== "class") throw new Error("class여야 한다");
      expect(started.candidates.map((c) => c.id)).toEqual([assignedClass!.id]);
    });

    it("강사 미리보기에서 다른 강사 반 소속 학생 매칭은 blocked로 가려진다", async () => {
      const [myClass] = await db
        .insert(classes)
        .values({
          branchId,
          name: "강사 담당반",
          grade: "초4",
          weekday: 3,
          track: "논리반",
        })
        .returning({ id: classes.id });
      const [otherClass] = await db
        .insert(classes)
        .values({
          branchId,
          name: "다른 강사반",
          grade: "초4",
          weekday: 3,
          track: "논리반",
        })
        .returning({ id: classes.id });
      const [otherStudent] = await db
        .insert(students)
        .values({
          branchId,
          name: "타반학생",
          givenName: "학생",
          grade: "초4",
          status: "enrolled",
        })
        .returning({ id: students.id });
      await db.insert(guardians).values({
        studentId: otherStudent!.id,
        phone: "01000000071",
        isPrimary: true,
      });
      await db.insert(enrollments).values({
        studentId: otherStudent!.id,
        classId: otherClass!.id,
        startDate: "2026-01-01",
      });

      const [teacherStaff] = await db
        .insert(staff)
        .values({
          email: "teacher-preview-blocked@test.com",
          name: "강사",
          role: "teacher",
          branchId,
        })
        .returning({ id: staff.id });
      await db.insert(staffClassAssignments).values({
        staffId: teacherStaff!.id,
        classId: myClass!.id,
      });
      const teacherScope: Scope = {
        kind: "teacher",
        staffId: teacherStaff!.id,
        branchId,
        classIds: [myClass!.id],
      };

      const buffer = xlsxBuffer([
        ["이름", "전화번호"],
        ["타반학생", "010-0000-0071"],
      ]);
      const started = await previewImport(
        teacherScope,
        { fileName: "명단.xlsx", buffer },
        db,
      );
      expect(started.stage).toBe("class");
      if (started.stage !== "class") throw new Error("class여야 한다");

      const ready = await confirmClass(
        teacherScope,
        started.importId,
        { kind: "existing", classId: myClass!.id },
        db,
      );
      expect(ready.stage).toBe("ready");
      if (ready.stage !== "ready") throw new Error("ready여야 한다");
      expect(ready.rows.map((r) => r.kind)).toEqual(["blocked"]);
    });

    it("강사는 다른 강사가 올린 가져오기를 이어받을 수 없다", async () => {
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
        { fileName: "명단.xlsx", buffer: rosterBuffer },
        db,
      );
      await expect(
        getImportPreview(teacherScope, started.importId, db),
      ).rejects.toThrow();
    });
  });
});
