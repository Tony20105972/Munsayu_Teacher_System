import { notFound } from "next/navigation";
import { eq, inArray, sql, type Column, type SQL } from "drizzle-orm";
import type { Scope, Staff } from "./types";

// scopeFor: 강사의 담당 반 범위는 Phase 2에서 staff_class_assignments로 채운다. Phase 1은 항상 빈 배열.
export async function scopeFor(staff: Staff): Promise<Scope> {
  if (staff.role === "hq_admin") {
    return { kind: "all", staffId: staff.id };
  }
  if (staff.branchId === null) {
    throw new Error("branch_manager, teacher는 branchId가 있어야 한다");
  }
  if (staff.role === "branch_manager") {
    return { kind: "branch", staffId: staff.id, branchId: staff.branchId };
  }
  return {
    kind: "teacher",
    staffId: staff.id,
    branchId: staff.branchId,
    classIds: [],
  };
}

export function branchCondition(scope: Scope, column: Column): SQL {
  if (scope.kind === "all") {
    return sql`true`;
  }
  return eq(column, scope.branchId);
}

// classCondition: branch(지점장)의 반 범위는 Phase 2에서 반의 branch_id로 채운다.
export function classCondition(scope: Scope, column: Column): SQL {
  if (scope.kind === "teacher") {
    if (scope.classIds.length === 0) {
      return sql`false`;
    }
    return inArray(column, scope.classIds);
  }
  return sql`true`;
}

export function assertBranch(scope: Scope, branchId: string): void {
  if (scope.kind === "all") {
    return;
  }
  if (scope.branchId !== branchId) {
    notFound();
  }
}
