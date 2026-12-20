import "server-only";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import {
  assertCanWriteClass,
  assertEnrolledInClass,
} from "@/server/auth/scope";
import type { Scope } from "@/server/auth/types";
import { audit } from "@/server/audit";
import { db as defaultDb } from "@/server/db/client";
import { classes, mediaAssets } from "@/server/db/schema";
import { getWeek } from "@/server/lessons/queries";
import { processImage } from "./process";
import {
  createSignedUploadUrl,
  downloadObject,
  incomingKey,
  removeObject,
  uploadObject,
} from "./storage";

type Db = PgDatabase<PgQueryResultHKT>;

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;
const UNREADABLE_IMAGE_MESSAGE =
  "사진을 열 수 없습니다. 아이폰 설정 > 카메라 > 포맷 > 높은 호환성으로 바꿔 주세요";

type UploadTarget = { key: string; url: string; token: string };

export type FinalizeUploadInput = {
  key: string;
  classWeekId: string;
  studentId?: string;
  kind: "correction" | "worksheet" | "board" | "other";
  stage?: "draft" | "marked" | "final";
  assignmentId?: string;
  correctionNotes?: string[];
  caption?: string;
};

async function classBranchId(classId: string, db: Db): Promise<string> {
  const [row] = await db
    .select({ branchId: classes.branchId })
    .from(classes)
    .where(eq(classes.id, classId))
    .limit(1);
  if (!row) notFound();
  return row.branchId;
}

export async function createUploadTargets(
  scope: Scope,
  input: { classWeekId: string; count: number },
  db: Db = defaultDb,
): Promise<UploadTarget[]> {
  const week = await getWeek(scope, input.classWeekId, db);
  await assertCanWriteClass(scope, week.classId, db);
  const branchId = await classBranchId(week.classId, db);

  const targets: UploadTarget[] = [];
  for (let i = 0; i < input.count; i++) {
    const key = incomingKey(branchId);
    const { url, token } = await createSignedUploadUrl(key);
    targets.push({ key, url, token });
  }
  return targets;
}

export async function finalizeUpload(
  scope: Scope,
  input: FinalizeUploadInput,
  db: Db = defaultDb,
): Promise<{ id: string }> {
  if (input.kind === "correction" && !input.stage) {
    throw new Error("첨삭본은 단계를 골라야 합니다");
  }

  const week = await getWeek(scope, input.classWeekId, db);
  await assertCanWriteClass(scope, week.classId, db);
  if (input.studentId) {
    await assertEnrolledInClass(input.studentId, week.classId, db);
  }
  const branchId = await classBranchId(week.classId, db);

  const original = await downloadObject(input.key);
  if (original.byteLength > MAX_UPLOAD_BYTES) {
    await removeObject([input.key]);
    throw new Error("사진은 한 장에 15MB를 넘을 수 없습니다");
  }

  let processed;
  try {
    // 첨삭본, 활동지는 종이 사진이라 그림자를 지우고 글씨를 선명하게 (원본은 그대로)
    processed = await processImage(original, {
      document: input.kind === "correction" || input.kind === "worksheet",
    });
  } catch {
    throw new Error(UNREADABLE_IMAGE_MESSAGE);
  }

  const assetId = randomUUID();
  const keyOriginal = `media/${branchId}/${assetId}/orig.jpg`;
  const keyDisplay = `media/${branchId}/${assetId}/display.webp`;
  const keyThumb = `media/${branchId}/${assetId}/thumb.webp`;

  await uploadObject(keyOriginal, processed.original.buffer, "image/jpeg");
  await uploadObject(keyDisplay, processed.display.buffer, "image/webp");
  await uploadObject(keyThumb, processed.thumb.buffer, "image/webp");
  await removeObject([input.key]);

  const [created] = await db
    .insert(mediaAssets)
    .values({
      id: assetId,
      branchId,
      classId: week.classId,
      classWeekId: input.classWeekId,
      studentId: input.studentId ?? null,
      kind: input.kind,
      stage: input.stage ?? null,
      assignmentId: input.assignmentId ?? null,
      keyOriginal,
      keyDisplay,
      keyThumb,
      width: processed.original.width,
      height: processed.original.height,
      bytes: processed.original.bytes,
      correctionNotes: input.correctionNotes ?? [],
      caption: input.caption ?? null,
      uploadedBy: scope.staffId,
    })
    .returning({ id: mediaAssets.id });

  await audit(db, {
    actorStaffId: scope.staffId,
    action: "media.upload",
    targetType: "media_asset",
    targetId: created!.id,
    branchId,
  });

  return { id: created!.id };
}

async function loadAssetForWrite(scope: Scope, assetId: string, db: Db) {
  const [asset] = await db
    .select()
    .from(mediaAssets)
    .where(eq(mediaAssets.id, assetId))
    .limit(1);
  if (!asset) {
    notFound();
  }
  await assertCanWriteClass(scope, asset.classId, db);
  return asset;
}

// 저장소 파일은 지우지 않는다 (archived_at만 표시)
export async function archiveAsset(
  scope: Scope,
  assetId: string,
  db: Db = defaultDb,
): Promise<void> {
  const asset = await loadAssetForWrite(scope, assetId, db);
  await db
    .update(mediaAssets)
    .set({ archivedAt: new Date() })
    .where(eq(mediaAssets.id, assetId));
  await audit(db, {
    actorStaffId: scope.staffId,
    action: "media.archive",
    targetType: "media_asset",
    targetId: assetId,
    branchId: asset.branchId,
  });
}

export async function updateCorrectionNotes(
  scope: Scope,
  assetId: string,
  notes: string[],
  db: Db = defaultDb,
): Promise<void> {
  const asset = await loadAssetForWrite(scope, assetId, db);
  await db
    .update(mediaAssets)
    .set({ correctionNotes: notes })
    .where(eq(mediaAssets.id, assetId));
  await audit(db, {
    actorStaffId: scope.staffId,
    action: "media.notes_edit",
    targetType: "media_asset",
    targetId: assetId,
    branchId: asset.branchId,
  });
}
