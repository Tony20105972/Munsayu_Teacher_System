import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { auditLogs } from "@/server/db/schema";
import type { AuditAction } from "./actions";

export type AuditInput = {
  actorStaffId: string | null;
  action: AuditAction;
  targetType: string;
  targetId?: string;
  branchId?: string;
  summary?: Record<string, string | number | boolean>;
};

export async function audit(
  db: PgDatabase<PgQueryResultHKT>,
  input: AuditInput,
): Promise<void> {
  await db.insert(auditLogs).values({
    actorStaffId: input.actorStaffId,
    action: input.action,
    targetType: input.targetType,
    targetId: input.targetId,
    branchId: input.branchId,
    summary: input.summary ?? {},
  });
}
