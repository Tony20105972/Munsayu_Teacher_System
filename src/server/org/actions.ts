import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { audit } from "@/server/audit";
import type { Scope } from "@/server/auth/types";
import { db as defaultDb } from "@/server/db/client";
import { branches, staff } from "@/server/db/schema";
import {
  createBranchSchema,
  inviteStaffSchema,
  updateBranchSchema,
  type CreateBranchInput,
  type InviteStaffInput,
  type UpdateBranchInput,
} from "./schemas";
import type { Role } from "@/server/auth/types";

type Db = PgDatabase<PgQueryResultHKT>;

function requireHqAdmin(scope: Scope): void {
  if (scope.kind !== "all") {
    notFound();
  }
}

export async function createBranch(
  scope: Scope,
  input: CreateBranchInput,
  db: Db = defaultDb,
) {
  requireHqAdmin(scope);
  const data = createBranchSchema.parse(input);

  return db.transaction(async (tx) => {
    const [branch] = await tx.insert(branches).values(data).returning();
    await audit(tx, {
      actorStaffId: scope.staffId,
      action: "branch.create",
      targetType: "branch",
      targetId: branch!.id,
    });
    return branch!;
  });
}

export async function updateBranch(
  scope: Scope,
  id: string,
  input: UpdateBranchInput,
  db: Db = defaultDb,
) {
  requireHqAdmin(scope);
  const data = updateBranchSchema.parse(input);

  return db.transaction(async (tx) => {
    const [branch] = await tx
      .update(branches)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(branches.id, id))
      .returning();
    if (!branch) {
      notFound();
    }
    await audit(tx, {
      actorStaffId: scope.staffId,
      action: "branch.update",
      targetType: "branch",
      targetId: id,
    });
    return branch;
  });
}

// inviteStaff: hq_admin은 모든 역할과 지점에 초대, teacher는 지점 미배정으로도 초대 가능.
// branch_manager는 자기 지점 teacher만.
export async function inviteStaff(
  scope: Scope,
  input: InviteStaffInput,
  db: Db = defaultDb,
) {
  if (scope.kind === "teacher") {
    notFound();
  }
  const data = inviteStaffSchema.parse(input);
  const email = data.email.trim().toLowerCase();

  if (scope.kind === "branch") {
    if (data.role !== "teacher" || data.branchId !== scope.branchId) {
      notFound();
    }
  }
  if (data.role === "branch_manager" && !data.branchId) {
    throw new Error("지점을 선택하세요.");
  }

  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ id: staff.id })
      .from(staff)
      .where(eq(staff.email, email))
      .limit(1);
    if (existing) {
      throw new Error("이미 등록된 이메일입니다.");
    }

    const [created] = await tx
      .insert(staff)
      .values({
        name: data.name,
        email,
        role: data.role,
        branchId: data.role === "hq_admin" ? null : data.branchId,
      })
      .returning();

    await audit(tx, {
      actorStaffId: scope.staffId,
      action: "staff.invite",
      targetType: "staff",
      targetId: created!.id,
      branchId: created!.branchId ?? undefined,
      summary: { role: data.role },
    });
    return created!;
  });
}

// changeRole: hq_admin만. 마지막 hq_admin을 내리지 못한다.
export async function changeRole(
  scope: Scope,
  staffId: string,
  role: Role,
  db: Db = defaultDb,
) {
  requireHqAdmin(scope);

  return db.transaction(async (tx) => {
    const [target] = await tx
      .select()
      .from(staff)
      .where(eq(staff.id, staffId))
      .limit(1);
    if (!target) {
      notFound();
    }

    if (target!.role === "hq_admin" && role !== "hq_admin") {
      const hqAdmins = await tx
        .select({ id: staff.id })
        .from(staff)
        .where(eq(staff.role, "hq_admin"));
      if (hqAdmins.length <= 1) {
        throw new Error("마지막 본사 계정은 강등할 수 없습니다.");
      }
      // hq_admin은 branchId가 없으므로 지점이 필요한 역할로는 이 액션만으로 바꿀 수 없다.
      throw new Error(
        "본사 계정을 다른 역할로 바꾸려면 지점을 먼저 정해야 합니다.",
      );
    }

    const [updated] = await tx
      .update(staff)
      .set({
        role,
        branchId: role === "hq_admin" ? null : target!.branchId,
        updatedAt: new Date(),
      })
      .where(eq(staff.id, staffId))
      .returning();

    await audit(tx, {
      actorStaffId: scope.staffId,
      action: "staff.role_change",
      targetType: "staff",
      targetId: staffId,
      branchId: updated!.branchId ?? undefined,
      summary: { from: target!.role, to: role },
    });
    return updated!;
  });
}

// setActive: hq_admin은 누구나, branch_manager는 자기 지점 teacher만. 자기 자신은 못 함.
export async function setActive(
  scope: Scope,
  staffId: string,
  active: boolean,
  db: Db = defaultDb,
) {
  if (scope.kind === "teacher") {
    notFound();
  }
  if (scope.staffId === staffId) {
    throw new Error("자기 자신의 상태는 바꿀 수 없습니다.");
  }

  return db.transaction(async (tx) => {
    const [target] = await tx
      .select()
      .from(staff)
      .where(eq(staff.id, staffId))
      .limit(1);
    if (!target) {
      notFound();
    }
    if (scope.kind === "branch") {
      if (target!.role !== "teacher" || target!.branchId !== scope.branchId) {
        notFound();
      }
    }

    const [updated] = await tx
      .update(staff)
      .set({ active, updatedAt: new Date() })
      .where(eq(staff.id, staffId))
      .returning();

    await audit(tx, {
      actorStaffId: scope.staffId,
      action: active ? "staff.reactivate" : "staff.deactivate",
      targetType: "staff",
      targetId: staffId,
      branchId: updated!.branchId ?? undefined,
    });
    return updated!;
  });
}
