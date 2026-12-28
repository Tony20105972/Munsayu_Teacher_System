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
import { runBulk, runForm } from "@/app/_lib/bulk-action";
import { ZodError } from "zod";
import {
  addStudentToClass,
  changeOwnClassBranch,
  createOwnClass,
  updateOwnStudent,
} from "@/server/roster/manual";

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

// 엑셀 없이 손으로: 자기 반 만들기, 반에 학생 한 명 넣기
function firstIssue(error: unknown): never {
  if (error instanceof ZodError) {
    throw new Error(error.issues[0]?.message ?? "입력값을 확인해 주세요.");
  }
  throw error;
}

const text = (formData: FormData, key: string) => {
  const v = String(formData.get(key) ?? "").trim();
  return v === "" ? undefined : v;
};

export async function createOwnClassAction(formData: FormData): Promise<void> {
  const scope = await teacherScope();
  await runForm(BACK, async () => {
    const classId = await createOwnClass(scope, {
      branchId: text(formData, "branchId"),
      name: String(formData.get("name") ?? ""),
      grade: text(formData, "grade"),
      weekday: Number(formData.get("weekday") ?? 1),
      track: String(formData.get("track") ?? "독해반") as "독해반" | "논리반",
    }).catch(firstIssue);
    return {
      back: `${BACK}?classId=${classId}`,
      message: "반을 만들었습니다. 이제 학생을 넣어 주세요.",
    };
  });
}

export async function changeClassBranchAction(
  formData: FormData,
): Promise<void> {
  const scope = await teacherScope();
  const classId = String(formData.get("classId") ?? "");
  await runForm(`${BACK}?classId=${encodeURIComponent(classId)}`, async () => {
    await changeOwnClassBranch(
      scope,
      classId,
      String(formData.get("branchId") ?? ""),
    ).catch(firstIssue);
    return "반의 지점을 바꿨습니다.";
  });
}

export async function addStudentAction(formData: FormData): Promise<void> {
  const scope = await teacherScope();
  const classId = String(formData.get("classId") ?? "");
  await runForm(`${BACK}?classId=${encodeURIComponent(classId)}`, async () => {
    await addStudentToClass(scope, classId, {
      name: String(formData.get("name") ?? ""),
      grade: text(formData, "grade"),
      school: text(formData, "school"),
      guardianPhone: text(formData, "guardianPhone"),
      guardianRelation: text(formData, "guardianRelation") as
        "모" | "부" | "기타" | undefined,
    }).catch(firstIssue);
    return "학생을 넣었습니다. 계속 넣으려면 아래 폼을 다시 채우세요.";
  });
}

export async function updateStudentAction(formData: FormData): Promise<void> {
  const scope = await teacherScope();
  const classId = String(formData.get("classId") ?? "");
  await runForm(`${BACK}?classId=${encodeURIComponent(classId)}`, async () => {
    await updateOwnStudent(
      scope,
      classId,
      String(formData.get("studentId") ?? ""),
      {
        name: String(formData.get("name") ?? ""),
        givenName: text(formData, "givenName"),
        grade: String(formData.get("grade") ?? ""),
        school: text(formData, "school"),
        guardianPhone: text(formData, "guardianPhone"),
      },
    ).catch(firstIssue);
    return "학생 정보를 고쳤습니다.";
  });
}
