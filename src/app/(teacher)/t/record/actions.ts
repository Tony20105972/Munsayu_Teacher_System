"use server";

import { requireStaff } from "@/server/auth/session";
import { scopeFor } from "@/server/auth/scope";
import { ensureAssessment } from "@/server/assessments/queries";
import { updateWeekInfo } from "@/server/lessons/queries";

export async function updateWeekInfoAction(
  weekId: string,
  input: { topic?: string; topicNote?: string; homeQuestion?: string },
): Promise<void> {
  const staff = await requireStaff();
  const scope = await scopeFor(staff);
  await updateWeekInfo(scope, weekId, input);
}

export async function setVocabMaxScoreAction(
  weekId: string,
  maxScore: number,
): Promise<void> {
  const staff = await requireStaff();
  const scope = await scopeFor(staff);
  await ensureAssessment(scope, weekId, "vocab", maxScore);
}
