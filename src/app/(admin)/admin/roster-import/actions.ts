"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/server/auth/session";
import { scopeFor } from "@/server/auth/scope";
import { applyCourses, applyRoster } from "@/server/roster/import/apply";
import {
  cancelImport,
  confirmRosterClassChoice,
  confirmRosterSlot,
  previewImport,
  type ClassChoice,
} from "@/server/roster/import/preview";
import type { Slot } from "@/server/roster/import/slot";

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "오류가 발생했습니다.";
}

export async function startImportAction(formData: FormData): Promise<void> {
  const current = await requireRole("hq_admin", "branch_manager");
  const scope = await scopeFor(current);
  const branchId =
    current.role === "hq_admin"
      ? String(formData.get("branchId") ?? "")
      : undefined;
  const file = formData.get("file");

  if (!(file instanceof File) || file.size === 0) {
    redirect(
      `/admin/roster-import?error=${encodeURIComponent("파일을 선택하세요.")}`,
    );
  }

  let importId: string | null = null;
  let failure: string | null = null;
  try {
    const buffer = Buffer.from(await (file as File).arrayBuffer());
    const result = await previewImport(scope, {
      fileName: (file as File).name,
      buffer,
      branchId,
    });
    importId = result.importId;
  } catch (error) {
    failure = errorMessage(error);
  }

  if (failure || !importId) {
    redirect(
      `/admin/roster-import?error=${encodeURIComponent(failure ?? "오류가 발생했습니다.")}`,
    );
  }
  redirect(`/admin/roster-import?importId=${importId}`);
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
      `/admin/roster-import?importId=${importId}&error=${encodeURIComponent(failure)}`,
    );
  }
  redirect(`/admin/roster-import?importId=${importId}`);
}

export async function setClassChoiceAction(formData: FormData): Promise<void> {
  const current = await requireRole("hq_admin", "branch_manager");
  const scope = await scopeFor(current);
  const importId = String(formData.get("importId") ?? "");
  const mode = String(formData.get("mode") ?? "");
  const choice: ClassChoice =
    mode === "new"
      ? {
          kind: "new",
          name: String(formData.get("name") ?? ""),
          track: formData.get("track") === "독해반" ? "독해반" : "논리반",
        }
      : { kind: "existing", classId: String(formData.get("classId") ?? "") };

  let failure: string | null = null;
  try {
    await confirmRosterClassChoice(scope, importId, choice);
  } catch (error) {
    failure = errorMessage(error);
  }

  if (failure) {
    redirect(
      `/admin/roster-import?importId=${importId}&error=${encodeURIComponent(failure)}`,
    );
  }
  redirect(`/admin/roster-import?importId=${importId}`);
}

export async function applyImportAction(formData: FormData): Promise<void> {
  const current = await requireRole("hq_admin", "branch_manager");
  const scope = await scopeFor(current);
  const importId = String(formData.get("importId") ?? "");
  const kind = String(formData.get("kind") ?? "");

  let failure: string | null = null;
  try {
    if (kind === "courses") {
      await applyCourses(scope, importId);
    } else {
      await applyRoster(scope, importId);
    }
  } catch (error) {
    failure = errorMessage(error);
  }

  if (failure) {
    redirect(
      `/admin/roster-import?importId=${importId}&error=${encodeURIComponent(failure)}`,
    );
  }
  revalidatePath("/admin/classes");
  revalidatePath("/admin/students");
  redirect(`/admin/roster-import?applied=1`);
}

export async function cancelImportAction(formData: FormData): Promise<void> {
  const current = await requireRole("hq_admin", "branch_manager");
  const scope = await scopeFor(current);
  const importId = String(formData.get("importId") ?? "");
  await cancelImport(scope, importId);
  redirect(`/admin/roster-import`);
}
