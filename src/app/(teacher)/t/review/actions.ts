"use server";

import { requireStaff } from "@/server/auth/session";
import { scopeFor } from "@/server/auth/scope";
import {
  approve,
  approveAll,
  copyFromLastWeek,
  saveFeedback,
  unapprove,
} from "@/server/feedback/actions";
import type { FeedbackInput } from "@/server/feedback/validate";
import { setReportMedia } from "@/server/report/media-selection";

export async function saveFeedbackAction(
  weekId: string,
  studentId: string,
  input: FeedbackInput,
): Promise<void> {
  const staff = await requireStaff();
  const scope = await scopeFor(staff);
  await saveFeedback(scope, weekId, studentId, input);
}

export async function approveAction(draftId: string): Promise<void> {
  const staff = await requireStaff();
  const scope = await scopeFor(staff);
  await approve(scope, draftId);
}

export async function approveAllAction(weekId: string): Promise<number> {
  const staff = await requireStaff();
  const scope = await scopeFor(staff);
  return approveAll(scope, weekId);
}

export async function unapproveAction(draftId: string): Promise<void> {
  const staff = await requireStaff();
  const scope = await scopeFor(staff);
  await unapprove(scope, draftId);
}

export async function copyFromLastWeekAction(
  weekId: string,
  studentId: string,
): Promise<FeedbackInput | null> {
  const staff = await requireStaff();
  const scope = await scopeFor(staff);
  return copyFromLastWeek(scope, weekId, studentId);
}

export async function setReportMediaAction(
  draftId: string,
  assetId: string,
  included: boolean,
): Promise<void> {
  const staff = await requireStaff();
  const scope = await scopeFor(staff);
  await setReportMedia(scope, draftId, assetId, included);
}
