import { describe, expect, it, beforeAll, afterAll } from "vitest";
import { createTestDb } from "@/server/db/test-db";
import { auditLogs, branches, staff } from "@/server/db/schema";
import { eq } from "drizzle-orm";
import { changeRole, inviteStaff, setActive } from "./actions";
import { listStaff } from "./queries";
import type { Scope } from "@/server/auth/types";

describe("org actions", () => {
  let db: Awaited<ReturnType<typeof createTestDb>>["db"];
  let close: () => Promise<void>;
  let branchA: string;
  let branchB: string;
  let hqId: string;
  let managerAId: string;
  let teacherAId: string;
  let teacherBId: string;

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
          email: "hq@test.com",
          name: "본사",
          role: "hq_admin",
          branchId: null,
        },
        {
          email: "manager-a@test.com",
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
      ])
      .returning({ id: staff.id, email: staff.email });
    hqId = staffRows.find((r) => r.email === "hq@test.com")!.id;
    managerAId = staffRows.find((r) => r.email === "manager-a@test.com")!.id;
    teacherAId = staffRows.find((r) => r.email === "teacher-a@test.com")!.id;
    teacherBId = staffRows.find((r) => r.email === "teacher-b@test.com")!.id;
  });

  afterAll(async () => {
    await close();
  });

  const hqScope: Scope = { kind: "all", staffId: "" };
  const managerAScope = (): Scope => ({
    kind: "branch",
    staffId: managerAId,
    branchId: branchA,
  });

  it("지점장은 자기 지점 직원만 본다", async () => {
    const rows = await listStaff(managerAScope(), db);
    expect(rows.every((r) => r.branchId === branchA)).toBe(true);
    expect(rows.find((r) => r.id === teacherBId)).toBeUndefined();
  });

  it("지점장은 본사 계정을 초대하지 못한다", async () => {
    await expect(
      inviteStaff(
        managerAScope(),
        {
          name: "새 본사",
          email: "new-hq@test.com",
          role: "hq_admin",
          branchId: null,
        },
        db,
      ),
    ).rejects.toThrow();
  });

  it("지점장은 자기 지점 teacher는 초대할 수 있고 audit에 남는다", async () => {
    const created = await inviteStaff(
      managerAScope(),
      {
        name: "새 강사",
        email: "new-teacher@test.com",
        role: "teacher",
        branchId: branchA,
      },
      db,
    );
    expect(created.branchId).toBe(branchA);

    const logs = await db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.targetId, created.id));
    expect(logs.length).toBe(1);
    expect(logs[0]!.action).toBe("staff.invite");
  });

  it("본사도 지점 없이 강사를 초대하지 못한다", async () => {
    await expect(
      inviteStaff(
        { ...hqScope, staffId: hqId },
        {
          name: "지점 없는 강사",
          email: "no-branch-teacher@test.com",
          role: "teacher",
          branchId: null,
        },
        db,
      ),
    ).rejects.toThrow("지점을 선택하세요.");
  });

  it("지점장은 자기 자신을 비활성화하지 못한다", async () => {
    await expect(
      setActive(managerAScope(), managerAId, false, db),
    ).rejects.toThrow();
  });

  it("지점장이 자기 지점 teacher를 비활성화하면 audit에 남는다", async () => {
    await setActive(managerAScope(), teacherAId, false, db);

    const [row] = await db.select().from(staff).where(eq(staff.id, teacherAId));
    expect(row!.active).toBe(false);

    const logs = await db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.targetId, teacherAId));
    expect(logs.find((l) => l.action === "staff.deactivate")).toBeTruthy();
  });

  it("지점장은 다른 지점 직원을 비활성화하지 못한다", async () => {
    await expect(
      setActive(managerAScope(), teacherBId, false, db),
    ).rejects.toThrow();
  });

  it("마지막 본사 계정은 강등할 수 없다", async () => {
    await expect(
      changeRole({ ...hqScope, staffId: hqId }, hqId, "branch_manager", db),
    ).rejects.toThrow("마지막 본사 계정은 강등할 수 없습니다.");
  });

  it("본사 계정이 둘 이상이어도 지점이 없으면 강등할 수 없다", async () => {
    const second = await inviteStaff(
      { ...hqScope, staffId: hqId },
      {
        name: "두번째 본사",
        email: "hq2@test.com",
        role: "hq_admin",
        branchId: null,
      },
      db,
    );

    await expect(
      changeRole(
        { ...hqScope, staffId: hqId },
        second.id,
        "branch_manager",
        db,
      ),
    ).rejects.toThrow("지점을 먼저 정해야 합니다");
  });

  it("branch_manager를 teacher로 바꾸면 audit에 남는다", async () => {
    await changeRole({ ...hqScope, staffId: hqId }, managerAId, "teacher", db);

    const [row] = await db.select().from(staff).where(eq(staff.id, managerAId));
    expect(row!.role).toBe("teacher");

    const logs = await db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.targetId, managerAId));
    expect(logs.find((l) => l.action === "staff.role_change")).toBeTruthy();
  });
});
