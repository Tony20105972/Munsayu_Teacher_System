import { and, eq } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { branchCondition } from "@/server/auth/scope";
import type { Scope } from "@/server/auth/types";
import { db as defaultDb } from "@/server/db/client";
import { classes, staffClassAssignments } from "@/server/db/schema";

type Db = PgDatabase<PgQueryResultHKT>;

// 숨긴 반 목록(복구, 완전 삭제용). 강사는 담당했던 반 중 숨긴 것만. scope.classIds에는 숨긴 반이 없어서 따로 읽는다
export async function listHiddenClasses(scope: Scope, db: Db = defaultDb) {
  const columns = { id: classes.id, name: classes.name, grade: classes.grade };
  if (scope.kind === "teacher") {
    return db
      .select(columns)
      .from(classes)
      .innerJoin(
        staffClassAssignments,
        eq(staffClassAssignments.classId, classes.id),
      )
      .where(
        and(
          eq(staffClassAssignments.staffId, scope.staffId),
          eq(classes.active, false),
        ),
      );
  }
  return db
    .select(columns)
    .from(classes)
    .where(
      and(branchCondition(scope, classes.branchId), eq(classes.active, false)),
    );
}
