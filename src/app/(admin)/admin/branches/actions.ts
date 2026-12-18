"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/server/auth/session";
import { scopeFor } from "@/server/auth/scope";
import { createBranch, updateBranch } from "@/server/org/actions";

function optionalText(value: FormDataEntryValue | null): string | undefined {
  const text = String(value ?? "").trim();
  return text === "" ? undefined : text;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "오류가 발생했습니다.";
}

export async function createBranchAction(formData: FormData): Promise<void> {
  console.log(
    JSON.stringify({
      evt: "debug-bug004-action-entry",
      action: "createBranch",
    }),
  );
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
