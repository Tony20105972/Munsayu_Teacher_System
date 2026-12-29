import "server-only";
import { and, asc, desc, eq, or } from "drizzle-orm";
import { notFound } from "next/navigation";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { weekLabel } from "@/lib/date";
import { audit } from "@/server/audit";
import { assertCanWriteClass } from "@/server/auth/scope";
import type { Scope } from "@/server/auth/types";
import { db as defaultDb } from "@/server/db/client";
import {
  classes,
  classWeeks,
  exportBatches,
  exportHandoffs,
  staff,
} from "@/server/db/schema";
import { getWeek } from "@/server/lessons/queries";

type Db = PgDatabase<PgQueryResultHKT>;

export type Recipient = {
  id: string;
  name: string;
  role: "hq_admin" | "branch_manager";
};

// 받을 수 있는 사람: 본사, 그리고 그 반 지점의 지점장. 담당 강사가 아니면 빈 목록
export async function listRecipients(
  scope: Scope,
  weekId: string,
  db: Db = defaultDb,
): Promise<Recipient[]> {
  const week = await getWeek(scope, weekId, db);
  if (!(await canWrite(scope, week.classId, db))) return [];
  const [cls] = await db
    .select({ branchId: classes.branchId })
    .from(classes)
    .where(eq(classes.id, week.classId))
    .limit(1);
  const rows = await db
    .select({ id: staff.id, name: staff.name, role: staff.role })
    .from(staff)
    .where(
      and(
        eq(staff.active, true),
        or(
          eq(staff.role, "hq_admin"),
          and(
            eq(staff.role, "branch_manager"),
            eq(staff.branchId, cls!.branchId),
          ),
        ),
      ),
    )
    .orderBy(asc(staff.role), asc(staff.name));
  return rows.filter((r) => r.id !== scope.staffId) as Recipient[];
}

async function canWrite(scope: Scope, classId: string, db: Db) {
  try {
    await assertCanWriteClass(scope, classId, db);
    return true;
  } catch {
    return false;
  }
}

// 다시 보내면 보낸 때만 새로 적는다
export async function sendHandoff(
  scope: Scope,
  weekId: string,
  recipientId: string,
  db: Db = defaultDb,
): Promise<string> {
  const week = await getWeek(scope, weekId, db);
  await assertCanWriteClass(scope, week.classId, db);
  const recipient = (await listRecipients(scope, weekId, db)).find(
    (r) => r.id === recipientId,
  );
  if (!recipient) {
    throw new Error("받는 사람을 다시 골라 주세요.");
  }
  const now = new Date();
  await db
    .insert(exportHandoffs)
    .values({
      classWeekId: weekId,
      recipientStaffId: recipient.id,
      senderStaffId: scope.staffId,
      sentAt: now,
    })
    .onConflictDoUpdate({
      target: [exportHandoffs.classWeekId, exportHandoffs.recipientStaffId],
      set: { senderStaffId: scope.staffId, sentAt: now, updatedAt: now },
    });
  await audit(db, {
    actorStaffId: scope.staffId,
    action: "export.handoff",
    targetType: "class_week",
    targetId: weekId,
    summary: { recipientId: recipient.id },
  });
  return recipient.name;
}

export async function listWeekHandoffs(
  scope: Scope,
  weekId: string,
  db: Db = defaultDb,
): Promise<{ recipientName: string; sentAt: string }[]> {
  await getWeek(scope, weekId, db);
  const rows = await db
    .select({ recipientName: staff.name, sentAt: exportHandoffs.sentAt })
    .from(exportHandoffs)
    .innerJoin(staff, eq(staff.id, exportHandoffs.recipientStaffId))
    .where(eq(exportHandoffs.classWeekId, weekId))
    .orderBy(desc(exportHandoffs.sentAt));
  return rows.map((r) => ({ ...r, sentAt: r.sentAt.toISOString() }));
}

export type ReceivedExport = {
  weekId: string;
  className: string;
  label: string;
  senderName: string | null;
  sentAt: string;
  // 그 주 마지막 내보내기. 없으면 아직 아무도 내려받지 않았다
  batch: { id: string; sentMarkedAt: string | null } | null;
};

// 내가 받은 것만. 지점을 옮긴 지점장에게는 이전 지점 것을 보이지 않는다
export async function listReceived(
  scope: Scope,
  db: Db = defaultDb,
): Promise<ReceivedExport[]> {
  if (scope.kind === "teacher") notFound();
  const rows = await db
    .select({
      weekId: classWeeks.id,
      date: classWeeks.date,
      className: classes.name,
      branchId: classes.branchId,
      senderName: staff.name,
      sentAt: exportHandoffs.sentAt,
    })
    .from(exportHandoffs)
    .innerJoin(classWeeks, eq(classWeeks.id, exportHandoffs.classWeekId))
    .innerJoin(classes, eq(classes.id, classWeeks.classId))
    .leftJoin(staff, eq(staff.id, exportHandoffs.senderStaffId))
    .where(eq(exportHandoffs.recipientStaffId, scope.staffId))
    .orderBy(desc(exportHandoffs.sentAt))
    .limit(50);

  const result: ReceivedExport[] = [];
  for (const row of rows) {
    if (scope.kind === "branch" && row.branchId !== scope.branchId) continue;
    const [batch] = await db
      .select({
        id: exportBatches.id,
        sentMarkedAt: exportBatches.sentMarkedAt,
      })
      .from(exportBatches)
      .where(
        and(
          eq(exportBatches.classWeekId, row.weekId),
          eq(exportBatches.kind, "weekly"),
        ),
      )
      .orderBy(desc(exportBatches.exportedAt))
      .limit(1);
    const [y, m, d] = row.date.split("-").map(Number);
    result.push({
      weekId: row.weekId,
      className: row.className,
      label: weekLabel(new Date(y!, m! - 1, d!)),
      senderName: row.senderName,
      sentAt: row.sentAt.toISOString(),
      batch: batch
        ? {
            id: batch.id,
            sentMarkedAt: batch.sentMarkedAt?.toISOString() ?? null,
          }
        : null,
    });
  }
  return result;
}
