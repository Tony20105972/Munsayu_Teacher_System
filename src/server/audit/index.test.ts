import { describe, expect, it, beforeAll, afterAll } from "vitest";
import { createTestDb } from "@/server/db/test-db";
import { auditLogs, branches, staff } from "@/server/db/schema";
import { audit } from "./index";

describe("audit", () => {
  let db: Awaited<ReturnType<typeof createTestDb>>["db"];
  let close: () => Promise<void>;
  let branchId: string;
  let staffId: string;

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
        email: "actor@test.com",
        name: "실장",
        role: "branch_manager",
        branchId,
      })
      .returning({ id: staff.id });
    staffId = inserted!.id;
  });

  afterAll(async () => {
    await close();
  });

  it("주어진 필드로 감사 로그 한 행을 남긴다", async () => {
    await audit(db, {
      actorStaffId: staffId,
      action: "staff.invite",
      targetType: "staff",
      targetId: staffId,
      branchId,
      summary: { role: "teacher" },
    });

    const rows = await db
      .select()
      .from(auditLogs)
      .then((r) => r.filter((row) => row.action === "staff.invite"));
    expect(rows.length).toBe(1);
    expect(rows[0]).toMatchObject({
      actorStaffId: staffId,
      action: "staff.invite",
      targetType: "staff",
      targetId: staffId,
      branchId,
      summary: { role: "teacher" },
    });
  });

  it("summary를 생략하면 빈 객체로 남긴다", async () => {
    await audit(db, {
      actorStaffId: staffId,
      action: "branch.create",
      targetType: "branch",
      targetId: branchId,
    });

    const rows = await db
      .select()
      .from(auditLogs)
      .then((r) => r.filter((row) => row.action === "branch.create"));
    expect(rows.length).toBe(1);
    expect(rows[0]!.summary).toEqual({});
    expect(rows[0]!.targetId).toBe(branchId);
    expect(rows[0]!.branchId).toBeNull();
  });

  it("actorStaffId가 null이어도 남긴다", async () => {
    await audit(db, {
      actorStaffId: null,
      action: "staff.deactivate",
      targetType: "staff",
      targetId: staffId,
    });

    const rows = await db
      .select()
      .from(auditLogs)
      .then((r) => r.filter((row) => row.action === "staff.deactivate"));
    expect(rows.length).toBe(1);
    expect(rows[0]!.actorStaffId).toBeNull();
  });

  it("트랜잭션 안에서도 같은 db로 쓸 수 있다", async () => {
    await db.transaction(async (tx) => {
      await audit(tx, {
        actorStaffId: staffId,
        action: "staff.role_change",
        targetType: "staff",
        targetId: staffId,
        summary: { from: "teacher", to: "branch_manager" },
      });
    });

    const rows = await db
      .select()
      .from(auditLogs)
      .then((r) => r.filter((row) => row.action === "staff.role_change"));
    expect(rows.length).toBe(1);
    expect(rows[0]!.summary).toEqual({ from: "teacher", to: "branch_manager" });
  });
});
