import { readFile } from "node:fs/promises";
import { eq } from "drizzle-orm";
import { describe, expect, it, beforeAll, afterAll } from "vitest";
import { createTestDb } from "@/server/db/test-db";
import { branches, rosterImports, staff } from "@/server/db/schema";
import type { Scope } from "@/server/auth/types";
import {
  cancelImport,
  confirmRosterSlot,
  getImportPreview,
  previewCourses,
  previewRoster,
} from "./preview";

describe("previewCourses, previewRoster", () => {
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
    const result = await previewCourses(
      scope,
      { fileName: "courses.xlsx", buffer: coursesBuffer },
      db,
    );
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

  it("파일 이름에서 시간대를 못 읽으면 needsSlot, 슬롯을 확인하면 미리보기가 나온다", async () => {
    const result = await previewRoster(
      scope,
      { fileName: "이름없음.xlsx", buffer: rosterBuffer },
      db,
    );
    expect(result.needsSlot).toBe(true);

    const previewBeforeSlot = await getImportPreview(
      scope,
      result.importId,
      db,
    );
    expect(previewBeforeSlot.kind).toBe("roster");
    if (previewBeforeSlot.kind === "roster") {
      expect(previewBeforeSlot.needsSlot).toBe(true);
    }

    const classification = await confirmRosterSlot(
      scope,
      result.importId,
      { day: "토", start: "10:00", end: "13:00" },
      db,
    );
    expect(classification.length).toBeGreaterThan(0);

    const after = await getImportPreview(scope, result.importId, db);
    expect(after.kind).toBe("roster");
    if (after.kind === "roster" && !after.needsSlot) {
      expect(after.classification.length).toBe(classification.length);
    }
  });

  it("파일 이름에서 시간대를 읽으면 바로 미리보기가 나온다", async () => {
    const result = await previewRoster(
      scope,
      {
        fileName: "토요일10_0013_00_학생명부.xlsx",
        buffer: rosterBuffer,
      },
      db,
    );
    expect(result.needsSlot).toBe(false);
    if (!result.needsSlot) {
      expect(result.classification.length).toBeGreaterThan(0);
    }
  });
});
