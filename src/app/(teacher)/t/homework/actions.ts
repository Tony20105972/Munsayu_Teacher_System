"use server";

import { requireStaff } from "@/server/auth/session";
import { scopeFor } from "@/server/auth/scope";
import {
  createAssignment,
  toggleStatus,
  updateAssignment,
} from "@/server/assignments/queries";

export async function createCommonAssignmentAction(
  classId: string,
  weekId: string,
  dueDate: string,
  title: string,
): Promise<string> {
  const staff = await requireStaff();
  const scope = await scopeFor(staff);
  return createAssignment(scope, {
    classId,
    assignedWeekId: weekId,
    dueDate,
    kind: "other",
    title,
  });
}

export async function createPersonalAssignmentAction(
  classId: string,
  weekId: string,
  dueDate: string,
  studentId: string,
  title: string,
): Promise<string> {
  const staff = await requireStaff();
  const scope = await scopeFor(staff);
  return createAssignment(scope, {
    classId,
    assignedWeekId: weekId,
    dueDate,
    kind: "other",
    title,
    studentId,
  });
}

export async function updateAssignmentTitleAction(
  assignmentId: string,
  title: string,
): Promise<void> {
  const staff = await requireStaff();
  const scope = await scopeFor(staff);
  await updateAssignment(scope, assignmentId, { title });
}

export async function toggleHomeworkAction(
  assignmentId: string,
  studentId: string,
  done: boolean,
): Promise<void> {
  const staff = await requireStaff();
  const scope = await scopeFor(staff);
  await toggleStatus(scope, assignmentId, studentId, done);
}
