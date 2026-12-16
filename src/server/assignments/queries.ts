import { and, eq, gte, inArray, isNull, lte, or } from "drizzle-orm";
import { notFound } from "next/navigation";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { homeworkSummary } from "@/server/analytics/weekly";
import {
  assertCanWriteClass,
  assertClass,
  assertEnrolledInClass,
  assertStudent,
} from "@/server/auth/scope";
import type { Scope } from "@/server/auth/types";
import { audit } from "@/server/audit";
import { db as defaultDb } from "@/server/db/client";
import {
  assignments,
  assignmentStatus,
  classes,
  enrollments,
} from "@/server/db/schema";
import { getWeek } from "@/server/lessons/queries";

type Db = PgDatabase<PgQueryResultHKT>;
type AssignmentKind = "reading" | "exercise" | "rewrite" | "other";

// getAssignment는 updateAssignment, archiveAssignment, toggleStatus(쓰기)에서만 쓴다.
async function getAssignment(scope: Scope, assignmentId: string, db: Db) {
  const [assignment] = await db
    .select()
    .from(assignments)
    .where(eq(assignments.id, assignmentId))
    .limit(1);
  if (!assignment) {
    notFound();
  }
  await assertClass(scope, assignment.classId, db);
  await assertCanWriteClass(scope, assignment.classId, db);
  return assignment;
}

export async function createAssignment(
  scope: Scope,
  input: {
    classId: string;
    assignedWeekId: string;
    dueDate: string;
    kind: AssignmentKind;
    title: string;
    studentId?: string;
  },
  db: Db = defaultDb,
): Promise<string> {
  await assertClass(scope, input.classId, db);
  await assertCanWriteClass(scope, input.classId, db);
  if (input.studentId) {
    await assertEnrolledInClass(input.studentId, input.classId, db);
  }

  const [created] = await db
    .insert(assignments)
    .values({
      classId: input.classId,
      assignedWeekId: input.assignedWeekId,
      dueDate: input.dueDate,
      kind: input.kind,
      title: input.title,
      studentId: input.studentId ?? null,
      createdBy: scope.staffId,
    })
    .returning({ id: assignments.id });
  return created!.id;
}

export async function updateAssignment(
  scope: Scope,
  assignmentId: string,
  input: {
    dueDate?: string;
    kind?: AssignmentKind;
    title?: string;
    studentId?: string | null;
  },
  db: Db = defaultDb,
): Promise<void> {
  const assignment = await getAssignment(scope, assignmentId, db);
  if (input.studentId) {
    await assertEnrolledInClass(input.studentId, assignment.classId, db);
  }
  await db
    .update(assignments)
    .set({ ...input, updatedAt: new Date() })
    .where(eq(assignments.id, assignmentId));
}

export async function archiveAssignment(
  scope: Scope,
  assignmentId: string,
  db: Db = defaultDb,
): Promise<void> {
  const assignment = await getAssignment(scope, assignmentId, db);
  const [cls] = await db
    .select({ branchId: classes.branchId })
    .from(classes)
    .where(eq(classes.id, assignment.classId))
    .limit(1);

  await db
    .update(assignments)
    .set({ archivedAt: new Date(), updatedAt: new Date() })
    .where(eq(assignments.id, assignmentId));

  await audit(db, {
    actorStaffId: scope.staffId,
    action: "assignment.archive",
    targetType: "assignment",
    targetId: assignmentId,
    branchId: cls?.branchId,
  });
}

export async function listAssigned(
  scope: Scope,
  weekId: string,
  db: Db = defaultDb,
) {
  await getWeek(scope, weekId, db);
  return db
    .select()
    .from(assignments)
    .where(
      and(
        eq(assignments.assignedWeekId, weekId),
        isNull(assignments.archivedAt),
      ),
    );
}

export async function listDue(
  scope: Scope,
  classId: string,
  dueDate: string,
  db: Db = defaultDb,
) {
  await assertClass(scope, classId, db);
  return db
    .select()
    .from(assignments)
    .where(
      and(
        eq(assignments.classId, classId),
        eq(assignments.dueDate, dueDate),
        isNull(assignments.archivedAt),
      ),
    );
}

export async function listDueWithStatus(
  scope: Scope,
  classId: string,
  dueDate: string,
  db: Db = defaultDb,
) {
  const due = await listDue(scope, classId, dueDate, db);
  const assignmentIds = due.map((a) => a.id);
  const statuses = assignmentIds.length
    ? await db
        .select()
        .from(assignmentStatus)
        .where(inArray(assignmentStatus.assignmentId, assignmentIds))
    : [];
  return { due, statuses };
}

export async function toggleStatus(
  scope: Scope,
  assignmentId: string,
  studentId: string,
  done: boolean,
  db: Db = defaultDb,
): Promise<void> {
  const assignment = await getAssignment(scope, assignmentId, db);
  await assertEnrolledInClass(studentId, assignment.classId, db);

  const [existing] = await db
    .select()
    .from(assignmentStatus)
    .where(
      and(
        eq(assignmentStatus.assignmentId, assignmentId),
        eq(assignmentStatus.studentId, studentId),
      ),
    )
    .limit(1);

  if (existing) {
    await db
      .update(assignmentStatus)
      .set({ done, checkedBy: scope.staffId, checkedAt: new Date() })
      .where(
        and(
          eq(assignmentStatus.assignmentId, assignmentId),
          eq(assignmentStatus.studentId, studentId),
        ),
      );
    return;
  }

  await db.insert(assignmentStatus).values({
    assignmentId,
    studentId,
    done,
    checkedBy: scope.staffId,
    checkedAt: new Date(),
  });
}

export async function completionRate(
  scope: Scope,
  studentId: string,
  from: string,
  to: string,
  db: Db = defaultDb,
): Promise<{ done: number; total: number }> {
  await assertStudent(scope, studentId, db);

  const due = await db
    .select({ id: assignments.id })
    .from(assignments)
    .where(
      and(
        gte(assignments.dueDate, from),
        lte(assignments.dueDate, to),
        isNull(assignments.archivedAt),
        or(
          eq(assignments.studentId, studentId),
          and(
            isNull(assignments.studentId),
            inArray(
              assignments.classId,
              db
                .select({ classId: enrollments.classId })
                .from(enrollments)
                .where(eq(enrollments.studentId, studentId)),
            ),
          ),
        ),
      ),
    );

  const dueIds = due.map((a) => a.id);
  const statuses = dueIds.length
    ? await db
        .select({
          assignmentId: assignmentStatus.assignmentId,
          done: assignmentStatus.done,
        })
        .from(assignmentStatus)
        .where(
          and(
            inArray(assignmentStatus.assignmentId, dueIds),
            eq(assignmentStatus.studentId, studentId),
          ),
        )
    : [];

  return homeworkSummary(due, statuses);
}
