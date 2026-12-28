import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { branchCondition } from "@/server/auth/scope";
import type { Scope } from "@/server/auth/types";
import { db as defaultDb } from "@/server/db/client";
import { branches, staff } from "@/server/db/schema";

type Db = PgDatabase<PgQueryResultHKT>;

export async function listBranches(scope: Scope, db: Db = defaultDb) {
  return db.select().from(branches).where(branchCondition(scope, branches.id));
}

// 반을 만들 때 고르는 지점 목록. 강사도 모든 지점의 이름을 본다 (ADR 0017)
export async function listBranchChoices(scope: Scope, db: Db = defaultDb) {
  return db
    .select({ id: branches.id, name: branches.name })
    .from(branches)
    .orderBy(branches.name);
}

export async function getBranch(scope: Scope, id: string, db: Db = defaultDb) {
  const [row] = await db
    .select()
    .from(branches)
    .where(and(eq(branches.id, id), branchCondition(scope, branches.id)))
    .limit(1);
  if (!row) {
    notFound();
  }
  return row;
}

export async function listStaff(scope: Scope, db: Db = defaultDb) {
  if (scope.kind === "teacher") {
    notFound();
  }
  return db.select().from(staff).where(branchCondition(scope, staff.branchId));
}

export async function getStaffMember(
  scope: Scope,
  id: string,
  db: Db = defaultDb,
) {
  if (scope.kind === "teacher") {
    notFound();
  }
  const [row] = await db
    .select()
    .from(staff)
    .where(and(eq(staff.id, id), branchCondition(scope, staff.branchId)))
    .limit(1);
  if (!row) {
    notFound();
  }
  return row;
}
