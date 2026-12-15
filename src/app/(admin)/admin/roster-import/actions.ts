"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/server/auth/session";
import { scopeFor } from "@/server/auth/scope";
import { applyCourses, applyRoster } from "@/server/roster/import/apply";
import {
  cancelImport,
  confirmRosterSlot,
  previewCourses,
  previewRoster,
} from "@/server/roster/import/preview";
import type { Slot } from "@/server/roster/import/slot";

type Tab = "courses" | "roster";

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "오류가 발생했습니다.";
}

function parseTab(value: FormDataEntryValue | null): Tab {
  return value === "roster" ? "roster" : "courses";
}

export async function startImportAction(formData: FormData): Promise<void> {
  const current = await requireRole("hq_admin", "branch_manager");
  const scope = await scopeFor(current);
  const tab = parseTab(formData.get("tab"));
  const branchId =
    current.role === "hq_admin"
      ? String(formData.get("branchId") ?? "")
      : undefined;
  const file = formData.get("file");

  if (!(file instanceof File) || file.size === 0) {
    redirect(
      `/admin/roster-import?tab=${tab}&error=${encodeURIComponent("파일을 선택하세요.")}`,
    );
  }

  let importId: string | null = null;
  let failure: string | null = null;
  try {
    const buffer = Buffer.from(await (file as File).arrayBuffer());
    const input = { fileName: (file as File).name, buffer, branchId };
    const result =
      tab === "courses"
        ? await previewCourses(scope, input)
        : await previewRoster(scope, input);
    importId = result.importId;
  } catch (error) {
    failure = errorMessage(error);
  }

  if (failure || !importId) {
    redirect(
      `/admin/roster-import?tab=${tab}&error=${encodeURIComponent(failure ?? "오류가 발생했습니다.")}`,
    );
  }
  redirect(`/admin/roster-import?tab=${tab}&importId=${importId}`);
}

export async function setSlotAction(formData: FormData): Promise<void> {
  const current = await requireRole("hq_admin", "branch_manager");
  const scope = await scopeFor(current);
  const importId = String(formData.get("importId") ?? "");
  const slot: Slot = {
    day: String(formData.get("day") ?? ""),
    start: String(formData.get("start") ?? ""),
    end: String(formData.get("end") ?? ""),
  };

  let failure: string | null = null;
  try {
    await confirmRosterSlot(scope, importId, slot);
  } catch (error) {
    failure = errorMessage(error);
  }

  if (failure) {
    redirect(
      `/admin/roster-import?tab=roster&importId=${importId}&error=${encodeURIComponent(failure)}`,
    );
  }
  redirect(`/admin/roster-import?tab=roster&importId=${importId}`);
}

export async function applyImportAction(formData: FormData): Promise<void> {
  const current = await requireRole("hq_admin", "branch_manager");
  const scope = await scopeFor(current);
  const importId = String(formData.get("importId") ?? "");
  const tab = parseTab(formData.get("tab"));

  let failure: string | null = null;
  try {
    if (tab === "courses") {
      await applyCourses(scope, importId);
    } else {
      await applyRoster(scope, importId);
    }
  } catch (error) {
    failure = errorMessage(error);
  }

  if (failure) {
    redirect(
      `/admin/roster-import?tab=${tab}&importId=${importId}&error=${encodeURIComponent(failure)}`,
    );
  }
  revalidatePath("/admin/classes");
  revalidatePath("/admin/students");
  redirect(`/admin/roster-import?tab=${tab}&applied=1`);
}

export async function cancelImportAction(formData: FormData): Promise<void> {
  const current = await requireRole("hq_admin", "branch_manager");
  const scope = await scopeFor(current);
  const importId = String(formData.get("importId") ?? "");
  const tab = parseTab(formData.get("tab"));
  await cancelImport(scope, importId);
  redirect(`/admin/roster-import?tab=${tab}`);
}
