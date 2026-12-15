"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/server/auth/session";
import { scopeFor } from "@/server/auth/scope";
import {
  moveEnrollment,
  updateStudent,
  upsertGuardian,
} from "@/server/roster/actions";

function optionalText(value: FormDataEntryValue | null): string | undefined {
  const text = String(value ?? "").trim();
  return text === "" ? undefined : text;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "오류가 발생했습니다.";
}

export async function updateStudentAction(formData: FormData): Promise<void> {
  const current = await requireRole("hq_admin", "branch_manager");
  const scope = await scopeFor(current);
  const id = String(formData.get("id") ?? "");

  let failure: string | null = null;
  try {
    await updateStudent(scope, id, {
      givenName: optionalText(formData.get("givenName")),
      grade: optionalText(formData.get("grade")),
      school: optionalText(formData.get("school")) ?? null,
      status: formData.get("status")
        ? (String(formData.get("status")) as "enrolled" | "paused" | "left")
        : undefined,
    });
  } catch (error) {
    failure = errorMessage(error);
  }

  if (failure) {
    redirect(`/admin/students/${id}?error=${encodeURIComponent(failure)}`);
  }
  revalidatePath("/admin/students");
  redirect(`/admin/students/${id}`);
}

export async function upsertGuardianAction(formData: FormData): Promise<void> {
  const current = await requireRole("hq_admin", "branch_manager");
  const scope = await scopeFor(current);
  const studentId = String(formData.get("studentId") ?? "");

  let failure: string | null = null;
  try {
    await upsertGuardian(scope, studentId, {
      id: optionalText(formData.get("id")),
      name: optionalText(formData.get("name")) ?? null,
      relation: formData.get("relation")
        ? (String(formData.get("relation")) as "모" | "부" | "기타")
        : null,
      phone: String(formData.get("phone") ?? ""),
      isPrimary: formData.get("isPrimary") === "on",
    });
  } catch (error) {
    failure = errorMessage(error);
  }

  if (failure) {
    redirect(
      `/admin/students/${studentId}?error=${encodeURIComponent(failure)}`,
    );
  }
  revalidatePath("/admin/students");
  redirect(`/admin/students/${studentId}`);
}

export async function moveEnrollmentAction(formData: FormData): Promise<void> {
  const current = await requireRole("hq_admin", "branch_manager");
  const scope = await scopeFor(current);
  const studentId = String(formData.get("studentId") ?? "");
  const fromClassId = String(formData.get("fromClassId") ?? "");
  const toClassId = String(formData.get("toClassId") ?? "");
  const date = String(formData.get("date") ?? "");

  let failure: string | null = null;
  try {
    await moveEnrollment(scope, studentId, fromClassId, toClassId, date);
  } catch (error) {
    failure = errorMessage(error);
  }

  if (failure) {
    redirect(
      `/admin/students/${studentId}?error=${encodeURIComponent(failure)}`,
    );
  }
  revalidatePath("/admin/students");
  redirect(`/admin/students/${studentId}`);
}
