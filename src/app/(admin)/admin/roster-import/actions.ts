"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/server/auth/session";
import { scopeFor } from "@/server/auth/scope";
import { applyRoster } from "@/server/roster/import/apply";
import {
  cancelImport,
  confirmClass,
  confirmColumns,
  previewImport,
  type ClassChoice,
  type ColumnChoiceInput,
} from "@/server/roster/import/preview";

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

export async function setColumnsAction(formData: FormData): Promise<void> {
  const current = await requireRole("hq_admin", "branch_manager");
  const scope = await scopeFor(current);
  const importId = String(formData.get("importId") ?? "");
  const sheetCount = Number(formData.get("sheetCount") ?? "0");
  const choices: ColumnChoiceInput[] = [];
  for (let i = 0; i < sheetCount; i++) {
    const sheetIndex = Number(formData.get(`sheetIndex-${i}`) ?? "-1");
    const nameColumn = Number(formData.get(`nameColumn-${i}`) ?? "-1");
    const phoneColumnRaw = String(formData.get(`phoneColumn-${i}`) ?? "");
    choices.push({
      sheetIndex,
      nameColumn,
      phoneColumn: phoneColumnRaw === "" ? null : Number(phoneColumnRaw),
    });
  }

  let failure: string | null = null;
  try {
    await confirmColumns(scope, importId, choices);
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

export async function setClassAction(formData: FormData): Promise<void> {
  const current = await requireRole("hq_admin", "branch_manager");
  const scope = await scopeFor(current);
  const importId = String(formData.get("importId") ?? "");
  const mode = String(formData.get("mode") ?? "");
  const choice: ClassChoice =
    mode === "new"
      ? { kind: "new", name: String(formData.get("name") ?? "") }
      : { kind: "existing", classId: String(formData.get("classId") ?? "") };

  let failure: string | null = null;
  try {
    await confirmClass(scope, importId, choice);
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
  const rowCount = Number(formData.get("rowCount") ?? "0");
  const startDates: Record<number, string> = {};
  for (let i = 0; i < rowCount; i++) {
    const value = formData.get(`startDate-${i}`);
    if (typeof value === "string" && value) {
      startDates[i] = value;
    }
  }

  let failure: string | null = null;
  try {
    await applyRoster(scope, importId, undefined, startDates);
  } catch (error) {
    failure = errorMessage(error);
  }

  if (failure) {
    redirect(
      `/admin/roster-import?importId=${importId}&error=${encodeURIComponent(failure)}`,
    );
  }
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
