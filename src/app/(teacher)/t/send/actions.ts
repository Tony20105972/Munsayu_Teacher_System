"use server";

import { requireStaff } from "@/server/auth/session";
import { scopeFor } from "@/server/auth/scope";
import { sendHandoff } from "@/server/export/handoff";
import { markSent } from "@/server/export/rows";

export async function markSentAction(batchId: string): Promise<void> {
  const staff = await requireStaff();
  const scope = await scopeFor(staff);
  await markSent(scope, batchId);
}

export async function sendHandoffAction(
  weekId: string,
  recipientId: string,
): Promise<void> {
  const staff = await requireStaff();
  const scope = await scopeFor(staff);
  await sendHandoff(scope, weekId, recipientId);
}
