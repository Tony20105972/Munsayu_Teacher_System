import { beforeEach, describe, expect, it } from "vitest";
import type { Scope } from "@/server/auth/types";
import { createTestDb } from "@/server/db/test-db";
import {
  auditLogs,
  branches,
  classes,
  rosterImports,
  staff,
  students,
} from "@/server/db/schema";
import {
  createBranch,
  deleteBranch,
  deleteBranches,
  updateBranch,
} from "./actions";

async function setup() {
  const { db } = await createTestDb();
  const [hq] = await db
    .insert(staff)
    .values({ email: "hq@test.com", name: "본사", role: "hq_admin" })
    .returning();
  const scope: Scope = { kind: "all", staffId: hq!.id };
  const branch = await createBranch(scope, { name: "분당" }, db);
  return { db, scope, branch };
}

describe("지점 이름 변경과 삭제", () => {
  let f: Awaited<ReturnType<typeof setup>>;
  beforeEach(async () => {
    f = await setup();
  });

  it("이름을 바꾸고, 이미 있는 이름은 사람이 읽을 문장으로 거절한다", async () => {
    const renamed = await updateBranch(
      f.scope,
      f.branch.id,
      { name: "분당점" },
      f.db,
    );
    expect(renamed.name).toBe("분당점");
    await createBranch(f.scope, { name: "대치본원" }, f.db);
    await expect(
      updateBranch(f.scope, f.branch.id, { name: "대치본원" }, f.db),
    ).rejects.toThrow("이미 있는 지점 이름입니다.");
  });

  it("빈 지점은 가져오기 기록과 함께 지우고 감사 로그를 남긴다", async () => {
    await f.db.insert(rosterImports).values({
      branchId: f.branch.id,
      kind: "roster",
      fileName: "a.xlsx",
      status: "cancelled",
    });
    await deleteBranch(f.scope, f.branch.id, f.db);
    expect(await f.db.select().from(branches)).toHaveLength(0);
    const logs = await f.db.select().from(auditLogs);
    expect(logs.map((l) => l.action)).toContain("branch.delete");
  });

  it("직원, 반, 학생이 남아 있으면 지우지 않는다", async () => {
    await f.db.insert(staff).values({
      email: "t@test.com",
      name: "강사",
      role: "teacher",
      branchId: f.branch.id,
    });
    await f.db.insert(classes).values({
      branchId: f.branch.id,
      name: "반",
      grade: "중1",
      weekday: 1,
      track: "독해반",
    });
    await f.db.insert(students).values({
      branchId: f.branch.id,
      name: "김가나",
      givenName: "가나",
      grade: "중1",
    });
    await expect(deleteBranch(f.scope, f.branch.id, f.db)).rejects.toThrow(
      "직원 1명, 반 1개, 학생 1명",
    );
    expect(await f.db.select().from(branches)).toHaveLength(1);
  });

  it("여러 빈 지점을 한 번에 지운다", async () => {
    const other = await createBranch(f.scope, { name: "대치본원" }, f.db);
    const n = await deleteBranches(f.scope, [f.branch.id, other.id], f.db);
    expect(n).toBe(2);
    expect(await f.db.select().from(branches)).toHaveLength(0);
  });

  it("고른 지점 중 하나라도 남은 것이 있으면 아무것도 지우지 않는다", async () => {
    const other = await createBranch(f.scope, { name: "대치본원" }, f.db);
    await f.db.insert(classes).values({
      branchId: other.id,
      name: "반",
      grade: "중1",
      weekday: 1,
      track: "독해반",
    });
    await expect(
      deleteBranches(f.scope, [f.branch.id, other.id], f.db),
    ).rejects.toThrow("대치본원: 반 1개");
    expect(await f.db.select().from(branches)).toHaveLength(2);
  });

  it("본사가 아니면 지우지 못한다", async () => {
    const manager: Scope = {
      kind: "branch",
      staffId: f.scope.staffId,
      branchId: f.branch.id,
    };
    await expect(deleteBranch(manager, f.branch.id, f.db)).rejects.toThrow();
    await expect(
      deleteBranches(manager, [f.branch.id], f.db),
    ).rejects.toThrow();
  });
});
