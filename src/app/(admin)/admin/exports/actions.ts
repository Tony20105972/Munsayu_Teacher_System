"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/server/auth/session";
import { scopeFor } from "@/server/auth/scope";
import { markSent } from "@/server/export/rows";

export async function markReceivedSentAction(
  formData: FormData,
): Promise<void> {
  const current = await requireRole("hq_admin", "branch_manager");
  const scope = await scopeFor(current);
  await markSent(scope, String(formData.get("batchId") ?? ""));
  revalidatePath("/admin/exports");
}
