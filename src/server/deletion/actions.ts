// 숨기기(복구 가능)와 완전 삭제: 학생, 반, 사진, 직원.
// 완전 삭제는 DB의 on delete cascade(0007)로 딸린 기록을 함께 지우고, 사진 파일은 커밋 뒤 저장소에서 지운다.
// 직원을 지우면 그 직원이 쓴 기록은 남고 작성자 칸만 비워진다(set null). 로그인 계정도 지운다.
// 권한: 학생과 반은 본사 전체, 지점장 자기 지점, 강사 자기 담당 반. 사진은 그 반 담당만. 직원은 본사 누구나(자기 빼고), 지점장 자기 지점 강사만.
import { and, eq, inArray, isNull, notInArray, type SQL } from "drizzle-orm";
import { notFound } from "next/navigation";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { audit } from "@/server/audit";
import type { AuditAction } from "@/server/audit/actions";
import { assertCanWriteClass } from "@/server/auth/scope";
import type { Scope } from "@/server/auth/types";
import type { LoginRef } from "@/server/auth/admin-users";
import { db as defaultDb } from "@/server/db/client";
import {
  classes,
  enrollments,
  mediaAssets,
  staff,
  staffClassAssignments,
  students,
} from "@/server/db/schema";

type Db = PgDatabase<PgQueryResultHKT>;

export const MAX_BULK = 200;

// 저장소와 로그인 계정 지우기. 테스트에서 바꿔 끼운다
export type DeleteDeps = {
  removeFiles: (keys: string[]) => Promise<void>;
  deleteLogins: (refs: LoginRef[]) => Promise<number>;
};

const defaultDeps: DeleteDeps = {
  removeFiles: async (keys) =>
    (await import("@/server/media/storage")).removeObject(keys),
  deleteLogins: async (refs) =>
    (await import("@/server/auth/admin-users")).deleteLogins(refs),
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function cleanIds(ids: string[]): string[] {
  const list = [...new Set(ids.map((id) => id.trim()))].filter((id) =>
    UUID.test(id),
  );
  if (list.length === 0) throw new Error("먼저 항목을 선택하세요.");
  if (list.length > MAX_BULK) {
    throw new Error(`한 번에 ${MAX_BULK}개까지 처리할 수 있습니다.`);
  }
  return list;
}

async function auditEach(
  db: Db,
  scope: Scope,
  action: AuditAction,
  targetType: string,
  rows: { id: string; branchId: string | null }[],
  summary?: (row: { id: string }) => Record<string, string>,
) {
  for (const row of rows) {
    await audit(db, {
      actorStaffId: scope.staffId,
      action,
      targetType,
      targetId: row.id,
      branchId: row.branchId ?? undefined,
      summary: summary?.(row),
    });
  }
}

// 강사가 담당한 반 전부(숨긴 반 포함). scope.classIds는 운영 중인 반만 담는다
async function assignedClassIds(scope: Scope, db: Db): Promise<string[]> {
  const rows = await db
    .select({ classId: staffClassAssignments.classId })
    .from(staffClassAssignments)
    .where(eq(staffClassAssignments.staffId, scope.staffId));
  return rows.map((r) => r.classId);
}

async function studentsInScope(scope: Scope, ids: string[], db: Db) {
  const rows = await db
    .select({ id: students.id, branchId: students.branchId })
    .from(students)
    .where(inArray(students.id, ids));
  if (rows.length !== ids.length) notFound();
  if (
    scope.kind === "branch" &&
    rows.some((r) => r.branchId !== scope.branchId)
  ) {
    notFound();
  }
  if (scope.kind === "teacher") {
    const mine = await assignedClassIds(scope, db);
    if (mine.length === 0) notFound();
    const inMine = await db
      .selectDistinct({ studentId: enrollments.studentId })
      .from(enrollments)
      .where(
        and(
          inArray(enrollments.studentId, ids),
          inArray(enrollments.classId, mine),
        ),
      );
    if (inMine.length !== ids.length) notFound();
    // 학생 숨기기, 삭제는 모든 반에 걸치므로 다른 강사 반에 다니는 학생은 지점장이 한다
    const elsewhere = await db
      .select({ id: enrollments.id })
      .from(enrollments)
      .where(
        and(
          inArray(enrollments.studentId, ids),
          isNull(enrollments.endDate),
          notInArray(enrollments.classId, mine),
        ),
      )
      .limit(1);
    if (elsewhere.length > 0) {
      throw new Error(
        "다른 강사의 반에도 다니는 학생이 있습니다. 지점장이나 본사에 요청하세요.",
      );
    }
  }
  return rows;
}

async function classesInScope(scope: Scope, ids: string[], db: Db) {
  const rows = await db
    .select({ id: classes.id, branchId: classes.branchId })
    .from(classes)
    .where(inArray(classes.id, ids));
  if (rows.length !== ids.length) notFound();
  if (
    scope.kind === "branch" &&
    rows.some((r) => r.branchId !== scope.branchId)
  ) {
    notFound();
  }
  if (scope.kind === "teacher") {
    const mine = new Set(await assignedClassIds(scope, db));
    if (rows.some((r) => !mine.has(r.id))) notFound();
  }
  return rows;
}

async function photosInScope(scope: Scope, ids: string[], db: Db) {
  const rows = await db
    .select({
      id: mediaAssets.id,
      branchId: mediaAssets.branchId,
      classId: mediaAssets.classId,
    })
    .from(mediaAssets)
    .where(inArray(mediaAssets.id, ids));
  if (rows.length !== ids.length) notFound();
  for (const classId of new Set(rows.map((r) => r.classId))) {
    await assertCanWriteClass(scope, classId, db);
  }
  return rows;
}

async function mediaKeys(db: Db, where: SQL): Promise<string[]> {
  const rows = await db
    .select({
      a: mediaAssets.keyOriginal,
      b: mediaAssets.keyDisplay,
      c: mediaAssets.keyThumb,
    })
    .from(mediaAssets)
    .where(where);
  return [...new Set(rows.flatMap((r) => [r.a, r.b, r.c]))];
}

// DB는 이미 지웠으므로 파일을 못 지워도 실패로 돌리지 않는다. 로그에는 개수만
async function removeFilesQuietly(deps: DeleteDeps, keys: string[]) {
  for (let i = 0; i < keys.length; i += 100) {
    try {
      await deps.removeFiles(keys.slice(i, i + 100));
    } catch {
      console.error(
        JSON.stringify({ evt: "media-remove-failed", count: keys.length }),
      );
      return;
    }
  }
}

// ---------- 학생 ----------

export async function hideStudents(
  scope: Scope,
  ids: string[],
  db: Db = defaultDb,
) {
  const list = cleanIds(ids);
  return db.transaction(async (tx) => {
    const rows = await studentsInScope(scope, list, tx);
    await tx
      .update(students)
      .set({ archivedAt: new Date(), updatedAt: new Date() })
      .where(inArray(students.id, list));
    await auditEach(tx, scope, "student.hide", "student", rows);
    return rows.length;
  });
}

export async function restoreStudents(
  scope: Scope,
  ids: string[],
  db: Db = defaultDb,
) {
  const list = cleanIds(ids);
  return db.transaction(async (tx) => {
    const rows = await studentsInScope(scope, list, tx);
    await tx
      .update(students)
      .set({ archivedAt: null, updatedAt: new Date() })
      .where(inArray(students.id, list));
    await auditEach(tx, scope, "student.restore", "student", rows);
    return rows.length;
  });
}

export async function deleteStudents(
  scope: Scope,
  ids: string[],
  db: Db = defaultDb,
  deps: DeleteDeps = defaultDeps,
) {
  const list = cleanIds(ids);
  const keys = await db.transaction(async (tx) => {
    const rows = await studentsInScope(scope, list, tx);
    const files = await mediaKeys(tx, inArray(mediaAssets.studentId, list));
    await tx.delete(students).where(inArray(students.id, list));
    await auditEach(tx, scope, "student.delete", "student", rows);
    return files;
  });
  await removeFilesQuietly(deps, keys);
  return list.length;
}

// ---------- 반 ----------

export async function hideClasses(
  scope: Scope,
  ids: string[],
  db: Db = defaultDb,
) {
  const list = cleanIds(ids);
  return db.transaction(async (tx) => {
    const rows = await classesInScope(scope, list, tx);
    await tx
      .update(classes)
      .set({ active: false, archivedAt: new Date(), updatedAt: new Date() })
      .where(inArray(classes.id, list));
    await auditEach(tx, scope, "class.hide", "class", rows);
    return rows.length;
  });
}

export async function restoreClasses(
  scope: Scope,
  ids: string[],
  db: Db = defaultDb,
) {
  const list = cleanIds(ids);
  return db.transaction(async (tx) => {
    const rows = await classesInScope(scope, list, tx);
    await tx
      .update(classes)
      .set({ active: true, archivedAt: null, updatedAt: new Date() })
      .where(inArray(classes.id, list));
    await auditEach(tx, scope, "class.restore", "class", rows);
    return rows.length;
  });
}

// 반을 지우면 그 반의 주차, 수업 기록, 점수, 과제, 사진, 피드백, 수강 기록이 함께 지워진다. 학생은 남는다
export async function deleteClasses(
  scope: Scope,
  ids: string[],
  db: Db = defaultDb,
  deps: DeleteDeps = defaultDeps,
) {
  const list = cleanIds(ids);
  const keys = await db.transaction(async (tx) => {
    const rows = await classesInScope(scope, list, tx);
    const files = await mediaKeys(tx, inArray(mediaAssets.classId, list));
    await tx.delete(classes).where(inArray(classes.id, list));
    await auditEach(tx, scope, "class.delete", "class", rows);
    return files;
  });
  await removeFilesQuietly(deps, keys);
  return list.length;
}

// ---------- 사진 ----------

export async function hidePhotos(
  scope: Scope,
  ids: string[],
  db: Db = defaultDb,
) {
  const list = cleanIds(ids);
  return db.transaction(async (tx) => {
    const rows = await photosInScope(scope, list, tx);
    await tx
      .update(mediaAssets)
      .set({ archivedAt: new Date() })
      .where(inArray(mediaAssets.id, list));
    await auditEach(tx, scope, "media.archive", "media_asset", rows);
    return rows.length;
  });
}

export async function deletePhotos(
  scope: Scope,
  ids: string[],
  db: Db = defaultDb,
  deps: DeleteDeps = defaultDeps,
) {
  const list = cleanIds(ids);
  const keys = await db.transaction(async (tx) => {
    const rows = await photosInScope(scope, list, tx);
    const files = await mediaKeys(tx, inArray(mediaAssets.id, list));
    await tx.delete(mediaAssets).where(inArray(mediaAssets.id, list));
    await auditEach(tx, scope, "media.delete", "media_asset", rows);
    return files;
  });
  await removeFilesQuietly(deps, keys);
  return list.length;
}

// ---------- 직원 ----------

// 직원 삭제: 쓴 기록은 남고 작성자 칸만 비워진다. 숨기기에 해당하는 것은 기존 비활성화(org/actions setActive)
export async function deleteStaff(
  scope: Scope,
  ids: string[],
  db: Db = defaultDb,
  deps: DeleteDeps = defaultDeps,
) {
  if (scope.kind === "teacher") notFound();
  const list = cleanIds(ids);
  if (list.includes(scope.staffId)) {
    throw new Error("자기 자신은 지울 수 없습니다.");
  }
  const logins = await db.transaction(async (tx) => {
    const rows = await tx.select().from(staff).where(inArray(staff.id, list));
    if (rows.length !== list.length) notFound();
    if (
      scope.kind === "branch" &&
      rows.some((r) => r.role !== "teacher" || r.branchId !== scope.branchId)
    ) {
      notFound();
    }
    await tx.delete(staff).where(inArray(staff.id, list));
    const roleOf = new Map(rows.map((r) => [r.id, r.role]));
    await auditEach(tx, scope, "staff.delete", "staff", rows, (r) => ({
      role: roleOf.get(r.id) ?? "",
    }));
    return rows.map((r) => ({ authUserId: r.authUserId, email: r.email }));
  });
  try {
    const failed = await deps.deleteLogins(logins);
    if (failed > 0) {
      console.error(JSON.stringify({ evt: "login-delete-failed", failed }));
    }
  } catch {
    console.error(
      JSON.stringify({ evt: "login-delete-failed", failed: logins.length }),
    );
  }
  return list.length;
}
