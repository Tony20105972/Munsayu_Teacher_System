"use server";

import { requireStaff } from "@/server/auth/session";
import { scopeFor } from "@/server/auth/scope";
import {
  deleteClasses,
  deleteStudents,
  hideClasses,
  hideStudents,
  restoreClasses,
  restoreStudents,
} from "@/server/deletion/actions";
import { runBulk } from "@/app/_lib/bulk-action";

// 강사 화면 학생과 반 정리: 담당 반과 그 반 학생만 (권한은 server/deletion에서 확인)
async function teacherScope() {
  return scopeFor(await requireStaff());
}

const BACK = "/t/students";

export async function hideStudentsAction(formData: FormData): Promise<void> {
  const scope = await teacherScope();
  await runBulk(
    formData,
    BACK,
    (ids) => hideStudents(scope, ids),
    (n) => `학생 ${n}명을 숨겼습니다.`,
  );
}

export async function restoreStudentsAction(formData: FormData): Promise<void> {
  const scope = await teacherScope();
  await runBulk(
    formData,
    BACK,
    (ids) => restoreStudents(scope, ids),
    (n) => `학생 ${n}명을 다시 보이게 했습니다.`,
  );
}

export async function deleteStudentsAction(formData: FormData): Promise<void> {
  const scope = await teacherScope();
  await runBulk(
    formData,
    BACK,
    (ids) => deleteStudents(scope, ids),
    (n) => `학생 ${n}명을 지웠습니다.`,
  );
}

export async function hideClassesAction(formData: FormData): Promise<void> {
  const scope = await teacherScope();
  await runBulk(
    formData,
    BACK,
    (ids) => hideClasses(scope, ids),
    (n) => `반 ${n}개를 숨겼습니다.`,
  );
}

export async function restoreClassesAction(formData: FormData): Promise<void> {
  const scope = await teacherScope();
  await runBulk(
    formData,
    BACK,
    (ids) => restoreClasses(scope, ids),
    (n) => `반 ${n}개를 다시 보이게 했습니다.`,
  );
}

export async function deleteClassesAction(formData: FormData): Promise<void> {
  const scope = await teacherScope();
  await runBulk(
    formData,
    BACK,
    (ids) => deleteClasses(scope, ids),
    (n) => `반 ${n}개를 지웠습니다.`,
  );
}
