"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { PostgresError } from "postgres";
import { requireRole } from "@/server/auth/session";
import { scopeFor } from "@/server/auth/scope";
import { changeRole, inviteStaff, setActive } from "@/server/org/actions";
import type { Role } from "@/server/auth/types";
import { deleteStaff } from "@/server/deletion/actions";
import { runBulk } from "@/app/_lib/bulk-action";

// DB 제약 위반은 SQL 원문이 아니라 사람이 읽을 문장으로 보여 준다.
const DB_CONSTRAINT_MESSAGES: Record<string, string> = {
  staff_branch_required: "지점을 선택하세요.",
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
    await inviteStaff(scope, {
      name: String(formData.get("name") ?? ""),
      email: String(formData.get("email") ?? ""),
      role,
      branchId,
    });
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
    await changeRole(scope, staffId, role);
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
    await setActive(scope, staffId, active);
  } catch (error) {
    failure = errorMessage(error);
  }

  if (failure) {
    redirect(`/admin/staff/${staffId}?error=${encodeURIComponent(failure)}`);
  }
  revalidatePath("/admin/staff");
  redirect(`/admin/staff/${staffId}`);
}

// 목록에서 고른 직원 비활성화(로그인 막기, 복구 가능)와 완전 삭제
export async function deactivateStaffAction(formData: FormData): Promise<void> {
  const current = await requireRole("hq_admin", "branch_manager");
  const scope = await scopeFor(current);
  await runBulk(
    formData,
    "/admin/staff",
    async (ids) => {
      for (const id of ids) await setActive(scope, id, false);
      return ids.length;
    },
    (n) =>
      `${n}명을 비활성화했습니다. 상세 화면에서 다시 활성화할 수 있습니다.`,
  );
}

export async function deleteStaffAction(formData: FormData): Promise<void> {
  const current = await requireRole("hq_admin", "branch_manager");
  const scope = await scopeFor(current);
  await runBulk(
    formData,
    "/admin/staff",
    (ids) => deleteStaff(scope, ids),
    (n) => `${n}명을 지웠습니다. 쓴 기록은 남아 있습니다.`,
  );
}
