"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { PostgresError } from "postgres";
import { runBulk } from "@/app/_lib/bulk-action";
import { requireRole } from "@/server/auth/session";
import { scopeFor } from "@/server/auth/scope";
import {
  createBranch,
  deleteBranch,
  deleteBranches,
  updateBranch,
} from "@/server/org/actions";

function optionalText(value: FormDataEntryValue | null): string | undefined {
  const text = String(value ?? "").trim();
  return text === "" ? undefined : text;
}

// DB 제약 위반은 SQL 원문이 아니라 사람이 읽을 문장으로 보여 준다.
const DB_CONSTRAINT_MESSAGES: Record<string, string> = {
  branches_name_unique: "이미 있는 지점 이름입니다.",
};

function errorMessage(error: unknown): string {
  if (error instanceof PostgresError) {
    return (
      (error.constraint_name &&
        DB_CONSTRAINT_MESSAGES[error.constraint_name]) ||
      "오류가 발생했습니다."
    );
  }
  return error instanceof Error ? error.message : "오류가 발생했습니다.";
}

export async function createBranchAction(formData: FormData): Promise<void> {
  const current = await requireRole("hq_admin");
  const scope = await scopeFor(current);

  let failure: string | null = null;
  try {
    await createBranch(scope, {
      name: String(formData.get("name") ?? ""),
      phone: optionalText(formData.get("phone")),
      address: optionalText(formData.get("address")),
    });
  } catch (error) {
    failure = errorMessage(error);
  }

  if (failure) {
    redirect(`/admin/branches?error=${encodeURIComponent(failure)}`);
  }
  revalidatePath("/admin/branches");
  redirect("/admin/branches");
}

export async function updateBranchAction(formData: FormData): Promise<void> {
  const current = await requireRole("hq_admin");
  const scope = await scopeFor(current);
  const id = String(formData.get("id") ?? "");

  let failure: string | null = null;
  try {
    await updateBranch(scope, id, {
      name: String(formData.get("name") ?? ""),
      phone: optionalText(formData.get("phone")),
      address: optionalText(formData.get("address")),
    });
  } catch (error) {
    failure = errorMessage(error);
  }

  if (failure) {
    redirect(`/admin/branches/${id}?error=${encodeURIComponent(failure)}`);
  }
  revalidatePath("/admin/branches");
  redirect("/admin/branches");
}

export async function deleteBranchAction(formData: FormData): Promise<void> {
  const current = await requireRole("hq_admin");
  const scope = await scopeFor(current);
  const id = String(formData.get("id") ?? "");

  let failure: string | null = null;
  try {
    await deleteBranch(scope, id);
  } catch (error) {
    failure = errorMessage(error);
  }

  if (failure) {
    redirect(`/admin/branches/${id}?error=${encodeURIComponent(failure)}`);
  }
  revalidatePath("/admin/branches");
  redirect("/admin/branches");
}

export async function deleteBranchesAction(formData: FormData): Promise<void> {
  const current = await requireRole("hq_admin");
  const scope = await scopeFor(current);
  await runBulk(
    formData,
    "/admin/branches",
    (ids) => deleteBranches(scope, ids),
    (n) => `지점 ${n}곳을 지웠습니다.`,
  );
}
