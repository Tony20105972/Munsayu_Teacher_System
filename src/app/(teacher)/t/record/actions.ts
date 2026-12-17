"use server";

import { headers } from "next/headers";
import { requireStaff } from "@/server/auth/session";
import { scopeFor } from "@/server/auth/scope";
import { ensureAssessment, setScore } from "@/server/assessments/queries";
import { toggleStatus } from "@/server/assignments/queries";
import { saveRecord, updateWeekInfo } from "@/server/lessons/queries";
import { newRequestId, runWithTiming, time } from "@/server/perf/timing";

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

export async function addAssessmentAction(
  weekId: string,
  kind: "reading" | "writing",
  maxScore: number,
): Promise<string> {
  const staff = await requireStaff();
  const scope = await scopeFor(staff);
  return ensureAssessment(scope, weekId, kind, maxScore);
}

export async function saveRecordAction(
  weekId: string,
  studentId: string,
  input: { attendance?: "present" | "late" | "absent"; memo?: string },
): Promise<void> {
  const reqId = (await headers()).get("x-request-id") ?? newRequestId();
  await runWithTiming(reqId, "action:saveRecord", async () => {
    const staff = await time("db:requireStaff", () => requireStaff());
    const scope = await time("db:scopeFor", () => scopeFor(staff));
    await time("db:saveRecord", () =>
      saveRecord(scope, weekId, studentId, input),
    );
  });
}

export async function setScoreAction(
  assessmentId: string,
  studentId: string,
  score: number | null,
): Promise<void> {
  const staff = await requireStaff();
  const scope = await scopeFor(staff);
  await setScore(scope, assessmentId, studentId, score);
}

export async function toggleAssignmentAction(
  assignmentId: string,
  studentId: string,
  done: boolean,
): Promise<void> {
  const staff = await requireStaff();
  const scope = await scopeFor(staff);
  await toggleStatus(scope, assignmentId, studentId, done);
}
