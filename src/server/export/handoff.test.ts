import { beforeEach, describe, expect, it } from "vitest";
import { createTestDb } from "@/server/db/test-db";
import {
  branches,
  classes,
  classWeeks,
  exportBatches,
  staff,
  staffClassAssignments,
} from "@/server/db/schema";
import type { Scope } from "@/server/auth/types";
import {
  listReceived,
  listRecipients,
  listWeekHandoffs,
  sendHandoff,
} from "./handoff";
import { exportWeekly, markSent } from "./rows";

async function setup() {
  const { db } = await createTestDb();
  const [a, b] = await db
    .insert(branches)
    .values([{ name: "대치본원" }, { name: "분당" }])
    .returning();
  const person = async (
    email: string,
    role: "teacher" | "branch_manager" | "hq_admin",
    branchId: string | null,
  ) =>
    (
      await db
        .insert(staff)
        .values({ email, name: email, role, branchId })
        .returning()
    )[0]!.id;
  const teacher = await person("t@test.com", "teacher", a!.id);
  const manager = await person("m@test.com", "branch_manager", a!.id);
  const otherManager = await person("o@test.com", "branch_manager", b!.id);
  const hq = await person("h@test.com", "hq_admin", null);
  const [cls] = await db
    .insert(classes)
    .values({
      branchId: a!.id,
      name: "A반",
      grade: "중1",
      weekday: 6,
      track: "논리반",
    })
    .returning();
  await db
    .insert(staffClassAssignments)
    .values({ staffId: teacher, classId: cls!.id });
  const [week] = await db
    .insert(classWeeks)
    .values({ classId: cls!.id, date: "2026-12-26" })
    .returning();
  const scopes = {
    teacher: {
      kind: "teacher",
      staffId: teacher,
      branchId: a!.id,
      classIds: [cls!.id],
    } as Scope,
    manager: { kind: "branch", staffId: manager, branchId: a!.id } as Scope,
    other: { kind: "branch", staffId: otherManager, branchId: b!.id } as Scope,
    hq: { kind: "all", staffId: hq } as Scope,
  };
  return {
    db,
    weekId: week!.id,
    managerId: manager,
    otherManagerId: otherManager,
    hqId: hq,
    ...scopes,
  };
}

describe("본사, 지점장에게 엑셀 보내기", () => {
  let f: Awaited<ReturnType<typeof setup>>;
  beforeEach(async () => {
    f = await setup();
  });

  it("받는 사람은 본사와 그 반 지점의 지점장", async () => {
    const ids = (await listRecipients(f.teacher, f.weekId, f.db)).map(
      (r) => r.id,
    );
    expect(ids.sort()).toEqual([f.managerId, f.hqId].sort());
    await expect(
      sendHandoff(f.teacher, f.weekId, f.otherManagerId, f.db),
    ).rejects.toThrow("받는 사람");
  });

  it("두 번 보내도 한 건이고 받은 사람 목록에 보인다", async () => {
    await sendHandoff(f.teacher, f.weekId, f.managerId, f.db);
    await sendHandoff(f.teacher, f.weekId, f.managerId, f.db);
    expect(await listWeekHandoffs(f.teacher, f.weekId, f.db)).toHaveLength(1);
    const received = await listReceived(f.manager, f.db);
    expect(received).toHaveLength(1);
    expect(received[0]).toMatchObject({ className: "A반", batch: null });
    expect(await listReceived(f.hq, f.db)).toEqual([]);
  });

  it("받은 사람만 내려받고 발송 완료를 표시한다", async () => {
    await expect(exportWeekly(f.hq, f.weekId, f.db)).rejects.toThrow();
    await sendHandoff(f.teacher, f.weekId, f.hqId, f.db);
    await exportWeekly(f.hq, f.weekId, f.db);
    const [batch] = await f.db.select().from(exportBatches);
    await expect(markSent(f.manager, batch!.id, f.db)).rejects.toThrow();
    await markSent(f.hq, batch!.id, f.db);
    const [after] = await f.db.select().from(exportBatches);
    expect(after!.sentMarkedAt).not.toBeNull();
  });
});
