"use server";

import { requireStaff } from "@/server/auth/session";
import { scopeFor } from "@/server/auth/scope";
import {
  archiveAsset,
  createUploadTargets,
  finalizeUpload,
  type FinalizeUploadInput,
} from "@/server/media/actions";
import { deletePhotos, hidePhotos } from "@/server/deletion/actions";

export async function requestUploadTargetsAction(
  weekId: string,
  count: number,
) {
  const staff = await requireStaff();
  const scope = await scopeFor(staff);
  return createUploadTargets(scope, { classWeekId: weekId, count });
}

export async function finalizeUploadAction(input: FinalizeUploadInput) {
  const staff = await requireStaff();
  const scope = await scopeFor(staff);
  return finalizeUpload(scope, input);
}

export async function archivePhotoAction(assetId: string): Promise<void> {
  const staff = await requireStaff();
  const scope = await scopeFor(staff);
  await archiveAsset(scope, assetId);
}

// 방금 올린 사진에서 고른 것 숨기기(목록에서 빠짐)와 완전 삭제(저장소 파일까지)
export async function hidePhotosAction(ids: string[]): Promise<number> {
  const staff = await requireStaff();
  const scope = await scopeFor(staff);
  return hidePhotos(scope, ids);
}

export async function deletePhotosAction(ids: string[]): Promise<number> {
  const staff = await requireStaff();
  const scope = await scopeFor(staff);
  return deletePhotos(scope, ids);
}
