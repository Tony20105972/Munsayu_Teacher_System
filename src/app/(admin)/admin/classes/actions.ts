"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/server/auth/session";
import { scopeFor } from "@/server/auth/scope";
import {
  archiveClass,
  assignTeachers,
  createClass,
  updateClass,
} from "@/server/roster/actions";
import {
  deleteClasses,
  hideClasses,
  restoreClasses,
} from "@/server/deletion/actions";
import { runBulk } from "@/app/_lib/bulk-action";

function optionalText(value: FormDataEntryValue | null): string | undefined {
  const text = String(value ?? "").trim();
  return text === "" ? undefined : text;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "오류가 발생했습니다.";
}

export async function createClassAction(formData: FormData): Promise<void> {
  const current = await requireRole("hq_admin", "branch_manager");
  const scope = await scopeFor(current);

  const branchId =
    current.role === "hq_admin"
      ? String(formData.get("branchId") ?? "")
      : (current.branchId ?? "");

  let failure: string | null = null;
  try {
    await createClass(scope, {
      branchId,
      name: String(formData.get("name") ?? ""),
      grade: String(formData.get("grade") ?? ""),
      weekday: Number(formData.get("weekday") ?? 0),
      startTime: optionalText(formData.get("startTime")),
      endTime: optionalText(formData.get("endTime")),
      track: String(formData.get("track") ?? "독해반") as "독해반" | "논리반",
      classdayLabel: optionalText(formData.get("classdayLabel")),
    });
  } catch (error) {
    failure = errorMessage(error);
  }

  if (failure) {
    redirect(`/admin/classes?error=${encodeURIComponent(failure)}`);
  }
  revalidatePath("/admin/classes");
  redirect("/admin/classes");
}

export async function updateClassAction(formData: FormData): Promise<void> {
  const current = await requireRole("hq_admin", "branch_manager");
  const scope = await scopeFor(current);
  const id = String(formData.get("id") ?? "");

  let failure: string | null = null;
  try {
    await updateClass(scope, id, {
      name: String(formData.get("name") ?? ""),
      grade: String(formData.get("grade") ?? ""),
      weekday: Number(formData.get("weekday") ?? 0),
      startTime: optionalText(formData.get("startTime")),
      endTime: optionalText(formData.get("endTime")),
      track: String(formData.get("track") ?? "독해반") as "독해반" | "논리반",
      classdayLabel: optionalText(formData.get("classdayLabel")),
    });
  } catch (error) {
    failure = errorMessage(error);
  }

  if (failure) {
    redirect(`/admin/classes/${id}?error=${encodeURIComponent(failure)}`);
  }
  revalidatePath("/admin/classes");
  redirect(`/admin/classes/${id}`);
}

export async function archiveClassAction(formData: FormData): Promise<void> {
  const current = await requireRole("hq_admin", "branch_manager");
  const scope = await scopeFor(current);
  const id = String(formData.get("id") ?? "");

  let failure: string | null = null;
  try {
    await archiveClass(scope, id);
  } catch (error) {
    failure = errorMessage(error);
  }

  if (failure) {
    redirect(`/admin/classes/${id}?error=${encodeURIComponent(failure)}`);
  }
  revalidatePath("/admin/classes");
  redirect("/admin/classes");
}

export async function assignTeachersAction(formData: FormData): Promise<void> {
  const current = await requireRole("hq_admin", "branch_manager");
  const scope = await scopeFor(current);
  const classId = String(formData.get("classId") ?? "");
  const staffIds = formData.getAll("staffIds").map((v) => String(v));

  let failure: string | null = null;
  try {
    await assignTeachers(scope, classId, staffIds);
  } catch (error) {
    failure = errorMessage(error);
  }

  if (failure) {
    redirect(`/admin/classes/${classId}?error=${encodeURIComponent(failure)}`);
  }
  revalidatePath("/admin/classes");
  redirect(`/admin/classes/${classId}`);
}

// 목록에서 고른 반 숨기기, 복구, 완전 삭제
async function classScope() {
  return scopeFor(await requireRole("hq_admin", "branch_manager"));
}

export async function hideClassesAction(formData: FormData): Promise<void> {
  const scope = await classScope();
  await runBulk(
    formData,
    "/admin/classes",
    (ids) => hideClasses(scope, ids),
    (n) => `반 ${n}개를 숨겼습니다.`,
  );
}

export async function restoreClassesAction(formData: FormData): Promise<void> {
  const scope = await classScope();
  await runBulk(
    formData,
    "/admin/classes",
    (ids) => restoreClasses(scope, ids),
    (n) => `반 ${n}개를 다시 보이게 했습니다.`,
  );
}

export async function deleteClassesAction(formData: FormData): Promise<void> {
  const scope = await classScope();
  await runBulk(
    formData,
    "/admin/classes",
    (ids) => deleteClasses(scope, ids),
    (n) => `반 ${n}개를 지웠습니다.`,
  );
}
