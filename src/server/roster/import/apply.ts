import { and, eq, isNull } from "drizzle-orm";
import { notFound } from "next/navigation";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { todayInSeoul } from "@/lib/date";
import { splitGivenName } from "@/lib/korean-name";
import { audit } from "@/server/audit";
import { assertCanWriteClass } from "@/server/auth/scope";
import type { Scope } from "@/server/auth/types";
import { db as defaultDb } from "@/server/db/client";
import {
  classes,
  enrollments,
  guardians,
  rosterImports,
  staffClassAssignments,
  students,
} from "@/server/db/schema";
import {
  classifyCourses,
  type CourseExisting,
  type CourseItem,
} from "./courses";
import {
  classKeyFor,
  classifyRoster,
  type RosterRow,
  type StudentExisting,
} from "./roster";
import type { RosterSlot } from "./preview";
import { WEEKDAY_MAP } from "./weekday";

type Db = PgDatabase<PgQueryResultHKT>;

function requireManager(scope: Scope): void {
  if (scope.kind === "teacher") {
    notFound();
  }
}

function todayString(): string {
  const date = todayInSeoul();
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

async function loadImport(
  scope: Scope,
  importId: string,
  kind: "courses" | "roster",
  tx: Db,
) {
  const [importRow] = await tx
    .select()
    .from(rosterImports)
    .where(eq(rosterImports.id, importId))
    .limit(1);
  if (!importRow) {
    notFound();
  }
  if (scope.kind !== "all" && importRow!.branchId !== scope.branchId) {
    notFound();
  }
  // 강사는 자신이 올린 가져오기만 반영할 수 있다
  if (scope.kind === "teacher" && importRow!.createdBy !== scope.staffId) {
    notFound();
  }
  if (importRow!.kind !== kind) {
    throw new Error(`${kind} 가져오기가 아닙니다.`);
  }
  if (importRow!.status !== "preview") {
    throw new Error("이미 반영되었거나 취소된 가져오기입니다.");
  }
  return importRow!;
}

// applyCourses: classdayLabel로 기존 반과 맞춰 추가, 변경한다. 같은 내용은 건드리지 않는다.
// 강사는 과정 현황을 올릴 수 없으므로(previewImport에서 이미 막음) 여기서도 관리자만 반영한다
export async function applyCourses(
  scope: Scope,
  importId: string,
  db: Db = defaultDb,
) {
  requireManager(scope);

  return db.transaction(async (tx) => {
    const importRow = await loadImport(scope, importId, "courses", tx);
    const items = (importRow.rows ?? []) as CourseItem[];

    const existingRows = await tx
      .select({
        classdayLabel: classes.classdayLabel,
        name: classes.name,
        weekday: classes.weekday,
        startTime: classes.startTime,
        endTime: classes.endTime,
        grade: classes.grade,
        track: classes.track,
      })
      .from(classes)
      .where(eq(classes.branchId, importRow.branchId));
    const existing: CourseExisting[] = existingRows
      .filter((row) => row.classdayLabel !== null)
      .map((row) => ({
        ...row,
        classdayLabel: row.classdayLabel!,
        // Postgres time 열은 초 단위까지 내려오므로(HH:MM:SS) 분 단위로 맞춘다
        startTime: row.startTime?.slice(0, 5) ?? null,
        endTime: row.endTime?.slice(0, 5) ?? null,
      }));

    const classification = classifyCourses(existing, items);

    let added = 0;
    let updated = 0;
    let same = 0;
    for (const entry of classification) {
      if (!entry.item.track) {
        throw new Error(`트랙을 알 수 없는 반: ${entry.item.classdayLabel}`);
      }
      if (entry.kind === "add") {
        await tx.insert(classes).values({
          branchId: importRow.branchId,
          name: entry.item.name,
          grade: entry.item.grade,
          weekday: entry.item.weekday,
          startTime: entry.item.startTime,
          endTime: entry.item.endTime,
          track: entry.item.track,
          classdayLabel: entry.item.classdayLabel,
        });
        added++;
      } else if (entry.kind === "update") {
        await tx
          .update(classes)
          .set({
            ...entry.changes,
            track: entry.changes.track ?? undefined,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(classes.branchId, importRow.branchId),
              eq(classes.classdayLabel, entry.item.classdayLabel),
            ),
          );
        updated++;
      } else {
        same++;
      }
    }

    const summary = { added, updated, same };
    await tx
      .update(rosterImports)
      .set({ rows: null, status: "applied", appliedAt: new Date(), summary })
      .where(eq(rosterImports.id, importId));

    await audit(tx, {
      actorStaffId: scope.staffId,
      action: "roster.import_apply",
      targetType: "roster_import",
      targetId: importId,
      branchId: importRow.branchId,
      summary: { kind: "courses", ...summary },
    });

    return summary;
  });
}

// resolveRosterClassChoice: '기본 출석반' 열이 없던 파일에서 고른(또는 새로 입력한) 반을
// classesByLabel에 끼워 넣는다. 새 반이면 지금 만들고, 올린 사람을 담당으로 지정한다.
// 같은 이름+시간대 반이 먼저 생겨 있으면(같은 파일을 다시 올린 경우 등) 그걸 그대로 쓴다.
async function resolveRosterClassChoice(
  scope: Scope,
  branchId: string,
  slot: RosterSlot,
  classesByLabel: Record<string, string>,
  tx: Db,
): Promise<void> {
  if (slot.hasBaseClassColumn || !slot.classChoice) return;
  const choice = slot.classChoice;
  const sentinelKey = classKeyFor("", slot);

  if (choice.kind === "existing") {
    classesByLabel[sentinelKey] = choice.classId;
    return;
  }

  const label = `${choice.name} ${slot.day} ${slot.start}`;
  const existingId = classesByLabel[label];
  if (existingId) {
    classesByLabel[sentinelKey] = existingId;
    return;
  }

  const weekday = WEEKDAY_MAP[slot.day];
  if (weekday === undefined) {
    throw new Error(`알 수 없는 요일: ${slot.day}`);
  }
  const [created] = await tx
    .insert(classes)
    .values({
      branchId,
      name: choice.name,
      grade: "",
      weekday,
      startTime: slot.start,
      endTime: slot.end,
      track: choice.track,
      classdayLabel: label,
    })
    .returning({ id: classes.id });
  const createdId = created!.id;
  await tx
    .insert(staffClassAssignments)
    .values({ staffId: scope.staffId, classId: createdId })
    .onConflictDoNothing();
  classesByLabel[sentinelKey] = createdId;
  classesByLabel[label] = createdId;
}

// applyRoster: 같은 학생(지점+이름+보호자 HP)을 찾아 추가, 변경한다. 퇴반은 end_date+status left.
// 파일에 없는 학생은 건드리지 않는다. 끝나면 rows를 null로 지운다.
// 강사는 자기 지점에서, 기존 반이면 담당 반일 때만 쓸 수 있다. 새로 만든 반은 올린 사람을 담당으로 지정한다
export async function applyRoster(
  scope: Scope,
  importId: string,
  db: Db = defaultDb,
) {
  return db.transaction(async (tx) => {
    const importRow = await loadImport(scope, importId, "roster", tx);
    const storedSlot = importRow.courseSlot as RosterSlot | null;
    if (
      !storedSlot ||
      (!storedSlot.hasBaseClassColumn && !storedSlot.classChoice)
    ) {
      throw new Error("시간대와 반을 먼저 확인하세요.");
    }
    const rows = (importRow.rows ?? []) as RosterRow[];
    const today = todayString();

    const classRows = await tx
      .select({
        id: classes.id,
        classdayLabel: classes.classdayLabel,
        grade: classes.grade,
      })
      .from(classes)
      .where(eq(classes.branchId, importRow.branchId));
    const classesByLabel: Record<string, string> = {};
    const gradeByClassId = new Map<string, string>();
    for (const row of classRows) {
      if (row.classdayLabel) classesByLabel[row.classdayLabel] = row.id;
      gradeByClassId.set(row.id, row.grade);
    }

    await resolveRosterClassChoice(
      scope,
      importRow.branchId,
      storedSlot,
      classesByLabel,
      tx,
    );

    const studentRows = await tx
      .select({
        id: students.id,
        name: students.name,
        school: students.school,
        status: students.status,
        guardianPhone: guardians.phone,
        classId: enrollments.classId,
      })
      .from(students)
      .leftJoin(
        guardians,
        and(
          eq(guardians.studentId, students.id),
          eq(guardians.isPrimary, true),
        ),
      )
      .leftJoin(
        enrollments,
        and(
          eq(enrollments.studentId, students.id),
          isNull(enrollments.endDate),
        ),
      )
      .where(eq(students.branchId, importRow.branchId));
    const existing: StudentExisting[] = studentRows.map((row) => ({
      id: row.id,
      name: row.name,
      guardianPhone: row.guardianPhone,
      school: row.school,
      status: row.status,
      classId: row.classId,
    }));

    const classification = classifyRoster(existing, rows, classesByLabel);

    if (scope.kind === "teacher") {
      // 목적지 반뿐 아니라, 이름+보호자 연락처로 매칭된 기존 학생이 지금
      // 있는 반도 담당이어야 한다. 아니면 강사가 다른 강사 반 학생을
      // 자기 파일에 끼워 넣어 반을 옮기거나 상태를 바꿀 수 있다
      const classIds = new Set<string>();
      for (const entry of classification) {
        if (entry.kind === "error") continue;
        classIds.add(entry.classId);
        if (
          (entry.kind === "update" || entry.kind === "same") &&
          entry.existing.classId
        ) {
          classIds.add(entry.existing.classId);
        }
      }
      for (const classId of classIds) {
        await assertCanWriteClass(scope, classId, tx);
      }
    }

    let added = 0;
    let updated = 0;
    let same = 0;
    let error = 0;
    for (const entry of classification) {
      if (entry.kind === "error") {
        error++;
        continue;
      }
      if (entry.kind === "same") {
        same++;
        continue;
      }
      if (entry.kind === "add") {
        const [student] = await tx
          .insert(students)
          .values({
            branchId: importRow.branchId,
            name: entry.row.name,
            givenName: splitGivenName(entry.row.name),
            grade: gradeByClassId.get(entry.classId) ?? "",
            school: entry.row.school,
            status: entry.row.status!,
          })
          .returning();
        await tx.insert(guardians).values({
          studentId: student!.id,
          name: null,
          relation: null,
          phone: entry.row.guardianPhone!,
          isPrimary: true,
        });
        if (entry.row.status !== "left") {
          await tx.insert(enrollments).values({
            studentId: student!.id,
            classId: entry.classId,
            startDate: today,
          });
        }
        added++;
        continue;
      }

      // update
      const becameLeft = entry.row.status === "left";
      const classIdChanged = entry.existing.classId !== entry.classId;
      await tx
        .update(students)
        .set({
          school: entry.row.school,
          status: entry.row.status!,
          updatedAt: new Date(),
        })
        .where(eq(students.id, entry.existing.id));
      if (becameLeft || classIdChanged) {
        if (entry.existing.classId) {
          await tx
            .update(enrollments)
            .set({ endDate: today })
            .where(
              and(
                eq(enrollments.studentId, entry.existing.id),
                isNull(enrollments.endDate),
              ),
            );
        }
        if (!becameLeft) {
          await tx.insert(enrollments).values({
            studentId: entry.existing.id,
            classId: entry.classId,
            startDate: today,
          });
        }
      }
      updated++;
    }

    const summary = { added, updated, same, error };
    await tx
      .update(rosterImports)
      .set({ rows: null, status: "applied", appliedAt: new Date(), summary })
      .where(eq(rosterImports.id, importId));

    await audit(tx, {
      actorStaffId: scope.staffId,
      action: "roster.import_apply",
      targetType: "roster_import",
      targetId: importId,
      branchId: importRow.branchId,
      summary: { kind: "roster", ...summary },
    });

    return summary;
  });
}
