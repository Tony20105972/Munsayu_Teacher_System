import { notFound } from "next/navigation";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { branchCondition } from "@/server/auth/scope";
import type { Scope } from "@/server/auth/types";
import { branches, staff } from "@/server/db/schema";

type Db = PgDatabase<PgQueryResultHKT>;

export async function listBranches(scope: Scope, db: Db) {
  return db.select().from(branches).where(branchCondition(scope, branches.id));
}

export async function listStaff(scope: Scope, db: Db) {
  if (scope.kind === "teacher") {
    notFound();
  }
  return db.select().from(staff).where(branchCondition(scope, staff.branchId));
}
