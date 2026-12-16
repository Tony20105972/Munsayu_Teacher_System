"use server";

import { requireStaff } from "@/server/auth/session";
import { scopeFor } from "@/server/auth/scope";
import {
  archiveAsset,
  createUploadTargets,
  finalizeUpload,
  type FinalizeUploadInput,
} from "@/server/media/actions";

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
