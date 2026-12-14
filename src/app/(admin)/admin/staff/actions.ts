"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/server/auth/session";
import { scopeFor } from "@/server/auth/scope";
import { changeRole, inviteStaff, setActive } from "@/server/org/actions";
import type { Role } from "@/server/auth/types";

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "오류가 발생했습니다.";
}

export async function inviteStaffAction(formData: FormData): Promise<void> {
  const current = await requireRole("hq_admin", "branch_manager");
  const scope = await scopeFor(current);

  const role = (
    current.role === "hq_admin"
      ? String(formData.get("role") ?? "teacher")
      : "teacher"
  ) as Role;
  const branchId =
    current.role === "hq_admin"
      ? role === "hq_admin"
        ? null
        : String(formData.get("branchId") ?? "") || null
      : current.branchId;

  let failure: string | null = null;
  try {
    await inviteStaff(
      scope,
      {
        name: String(formData.get("name") ?? ""),
        email: String(formData.get("email") ?? ""),
        role,
        branchId,
      },
      db,
    );
  } catch (error) {
    failure = errorMessage(error);
  }

  if (failure) {
    redirect(`/admin/staff?error=${encodeURIComponent(failure)}`);
  }
  revalidatePath("/admin/staff");
  redirect("/admin/staff");
}

export async function changeRoleAction(formData: FormData): Promise<void> {
  const current = await requireRole("hq_admin");
  const scope = await scopeFor(current);
  const staffId = String(formData.get("staffId") ?? "");
  const role = String(formData.get("role") ?? "") as Role;

  let failure: string | null = null;
  try {
    await changeRole(scope, staffId, role, db);
  } catch (error) {
    failure = errorMessage(error);
  }

  if (failure) {
    redirect(`/admin/staff/${staffId}?error=${encodeURIComponent(failure)}`);
  }
  revalidatePath("/admin/staff");
  redirect(`/admin/staff/${staffId}`);
}

export async function setActiveAction(formData: FormData): Promise<void> {
  const current = await requireRole("hq_admin", "branch_manager");
  const scope = await scopeFor(current);
  const staffId = String(formData.get("staffId") ?? "");
  const active = formData.get("active") === "true";

  let failure: string | null = null;
  try {
    await setActive(scope, staffId, active, db);
  } catch (error) {
    failure = errorMessage(error);
  }

  if (failure) {
    redirect(`/admin/staff/${staffId}?error=${encodeURIComponent(failure)}`);
  }
  revalidatePath("/admin/staff");
  redirect(`/admin/staff/${staffId}`);
}
