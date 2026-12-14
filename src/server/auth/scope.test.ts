import { describe, expect, it, beforeAll, afterAll } from "vitest";
import { createTestDb } from "@/server/db/test-db";
import { branches, staff } from "@/server/db/schema";
import { branchCondition, classCondition, scopeFor } from "./scope";
import type { Staff } from "./types";

describe("scope", () => {
  let db: Awaited<ReturnType<typeof createTestDb>>["db"];
  let close: () => Promise<void>;
  let branchA: string;
  let branchB: string;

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

    await db.insert(staff).values([
      { email: "hq@test.com", name: "본사", role: "hq_admin", branchId: null },
      {
        email: "branch-a@test.com",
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
    ]);
  });

  afterAll(async () => {
    await close();
  });

  function toStaff(row: typeof staff.$inferSelect): Staff {
    return {
      id: row.id,
      name: row.name,
      email: row.email,
      role: row.role,
      branchId: row.branchId,
      active: row.active,
    };
  }

  it("hq_admin은 all scope를 받는다", async () => {
    const hq = (await db.select().from(staff)).find(
      (r) => r.role === "hq_admin",
    )!;
    const scope = await scopeFor(toStaff(hq));
    expect(scope).toEqual({ kind: "all", staffId: hq.id });
  });

  it("branch_manager는 자기 지점 branch scope를 받는다", async () => {
    const manager = (await db.select().from(staff)).find(
      (r) => r.role === "branch_manager",
    )!;
    const scope = await scopeFor(toStaff(manager));
    expect(scope).toEqual({
      kind: "branch",
      staffId: manager.id,
      branchId: branchA,
    });
  });

  it("teacher는 자기 지점, 빈 classIds로 teacher scope를 받는다", async () => {
    const teacher = (await db.select().from(staff)).find(
      (r) => r.role === "teacher" && r.branchId === branchA,
    )!;
    const scope = await scopeFor(toStaff(teacher));
    expect(scope).toEqual({
      kind: "teacher",
      staffId: teacher.id,
      branchId: branchA,
      classIds: [],
    });
  });

  it("branchCondition: all scope는 모든 지점 행을 돌려준다", async () => {
    const scope = { kind: "all" as const, staffId: "x" };
    const rows = await db
      .select()
      .from(staff)
      .where(branchCondition(scope, staff.branchId));
    expect(rows.length).toBe(4);
  });

  it("branchCondition: branch scope는 자기 지점 행만 돌려준다", async () => {
    const scope = {
      kind: "branch" as const,
      staffId: "x",
      branchId: branchA,
    };
    const rows = await db
      .select()
      .from(staff)
      .where(branchCondition(scope, staff.branchId));
    expect(rows.every((r) => r.branchId === branchA)).toBe(true);
    expect(rows.length).toBe(2);
  });

  it("classCondition: teacher scope에서 classIds가 비면 아무 행도 안 돌려준다", async () => {
    const scope = {
      kind: "teacher" as const,
      staffId: "x",
      branchId: branchA,
      classIds: [],
    };
    const rows = await db
      .select()
      .from(staff)
      .where(classCondition(scope, staff.id));
    expect(rows.length).toBe(0);
  });

  it("classCondition: teacher scope에서 classIds가 있으면 그 id만 돌려준다", async () => {
    const teacher = (await db.select().from(staff)).find(
      (r) => r.role === "teacher" && r.branchId === branchA,
    )!;
    const scope = {
      kind: "teacher" as const,
      staffId: "x",
      branchId: branchA,
      classIds: [teacher.id],
    };
    const rows = await db
      .select()
      .from(staff)
      .where(classCondition(scope, staff.id));
    expect(rows.map((r) => r.id)).toEqual([teacher.id]);
  });
});
