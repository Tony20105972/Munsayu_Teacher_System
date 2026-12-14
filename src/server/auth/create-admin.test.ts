import { describe, expect, it, beforeAll, afterAll } from "vitest";
import { eq } from "drizzle-orm";
import { createTestDb } from "@/server/db/test-db";
import { staff } from "@/server/db/schema";
import { createAdminIfMissing } from "./create-admin";

describe("createAdminIfMissing", () => {
  let db: Awaited<ReturnType<typeof createTestDb>>["db"];
  let close: () => Promise<void>;

  beforeAll(async () => {
    const testDb = await createTestDb();
    db = testDb.db;
    close = testDb.close;
  });

  afterAll(async () => {
    await close();
  });

  it("없는 이메일이면 hq_admin으로 만든다", async () => {
    const result = await createAdminIfMissing(
      { db },
      "ADMIN@test.com",
      "본사 관리자",
    );

    expect(result.created).toBe(true);

    const [row] = await db
      .select()
      .from(staff)
      .where(eq(staff.email, "admin@test.com"))
      .limit(1);
    expect(row).toMatchObject({
      email: "admin@test.com",
      name: "본사 관리자",
      role: "hq_admin",
      active: true,
      branchId: null,
    });
  });

  it("같은 이메일이 있으면 아무것도 안 한다", async () => {
    const result = await createAdminIfMissing(
      { db },
      "admin@test.com",
      "다른 이름",
    );

    expect(result.created).toBe(false);

    const rows = await db
      .select()
      .from(staff)
      .where(eq(staff.email, "admin@test.com"));
    expect(rows).toHaveLength(1);
    expect(rows[0]?.name).toBe("본사 관리자");
  });
});
