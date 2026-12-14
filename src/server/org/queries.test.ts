import { describe, expect, it, beforeAll, afterAll } from "vitest";
import { createTestDb } from "@/server/db/test-db";
import { branches, staff } from "@/server/db/schema";
import { getBranch, getStaffMember } from "./queries";
import type { Scope } from "@/server/auth/types";

describe("org queries: getBranch, getStaffMember", () => {
  let db: Awaited<ReturnType<typeof createTestDb>>["db"];
  let close: () => Promise<void>;
  let branchA: string;
  let branchB: string;
  let teacherAId: string;

  beforeAll(async () => {
    const testDb = await createTestDb();
    db = testDb.db;
    close = testDb.close;

    const inserted = await db
      .insert(branches)
      .values([{ name: "대치본원" }, { name: "분당" }])
      .returning({ id: branches.id });
    branchA = inserted[0]!.id;
    branchB = inserted[1]!.id;

    const staffRows = await db
      .insert(staff)
      .values([
        {
          email: "teacher-a@test.com",
          name: "대치본원 강사",
          role: "teacher",
          branchId: branchA,
        },
      ])
      .returning({ id: staff.id });
    teacherAId = staffRows[0]!.id;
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

  it("hq_admin은 어떤 지점이든 조회한다", async () => {
    const row = await getBranch(hqScope, branchB, db);
    expect(row.id).toBe(branchB);
  });

  it("지점장이 다른 지점을 조회하면 404", async () => {
    await expect(getBranch(managerAScope(), branchB, db)).rejects.toThrow();
  });

  it("지점장은 자기 지점 직원을 조회한다", async () => {
    const row = await getStaffMember(managerAScope(), teacherAId, db);
    expect(row.id).toBe(teacherAId);
  });

  it("teacher scope는 직원 조회가 404", async () => {
    const teacherScope: Scope = {
      kind: "teacher",
      staffId: "",
      branchId: branchA,
      classIds: [],
    };
    await expect(
      getStaffMember(teacherScope, teacherAId, db),
    ).rejects.toThrow();
  });
});
