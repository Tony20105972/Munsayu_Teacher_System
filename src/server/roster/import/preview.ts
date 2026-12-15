import { and, eq, isNull } from "drizzle-orm";
import { notFound } from "next/navigation";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { config } from "@/server/config";
import type { Scope } from "@/server/auth/types";
import { db as defaultDb } from "@/server/db/client";
import {
  classes,
  enrollments,
  guardians,
  rosterImports,
  students,
} from "@/server/db/schema";
import { parseSheet } from "./parse";
import {
  classifyCourses,
  readCourses,
  type CourseClassification,
  type CourseExisting,
  type CourseItem,
} from "./courses";
import {
  classifyRoster,
  readRoster,
  type RosterClassification,
  type RosterRow,
  type StudentExisting,
} from "./roster";
import { slotFromFileName, type Slot } from "./slot";

type Db = PgDatabase<PgQueryResultHKT>;

function requireManager(scope: Scope): void {
  if (scope.kind === "teacher") {
    notFound();
  }
}

// branchId: hq(scope.kind 'all')는 직접 지정, branch는 scope.branchId 고정
function resolveBranchId(scope: Scope, branchId?: string): string {
  if (scope.kind === "branch") {
    return scope.branchId;
  }
  if (!branchId) {
    throw new Error("지점을 선택해야 합니다.");
  }
  return branchId;
}

async function loadCourseExisting(
  branchId: string,
  db: Db,
): Promise<CourseExisting[]> {
  const rows = await db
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
    .where(eq(classes.branchId, branchId));
  return rows
    .filter((row) => row.classdayLabel !== null)
    .map((row) => ({
      ...row,
      classdayLabel: row.classdayLabel!,
      // Postgres time 열은 초 단위까지 내려오므로(HH:MM:SS) 분 단위로 맞춘다
      startTime: row.startTime?.slice(0, 5) ?? null,
      endTime: row.endTime?.slice(0, 5) ?? null,
    }));
}

async function loadStudentExisting(
  branchId: string,
  db: Db,
): Promise<{
  existing: StudentExisting[];
  classesByLabel: Record<string, string>;
}> {
  const classRows = await db
    .select({ id: classes.id, classdayLabel: classes.classdayLabel })
    .from(classes)
    .where(eq(classes.branchId, branchId));
  const classesByLabel: Record<string, string> = {};
  for (const row of classRows) {
    if (row.classdayLabel) classesByLabel[row.classdayLabel] = row.id;
  }

  const studentRows = await db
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
      and(eq(guardians.studentId, students.id), eq(guardians.isPrimary, true)),
    )
    .leftJoin(
      enrollments,
      and(eq(enrollments.studentId, students.id), isNull(enrollments.endDate)),
    )
    .where(eq(students.branchId, branchId));
  const existing: StudentExisting[] = studentRows.map((row) => ({
    id: row.id,
    name: row.name,
    guardianPhone: row.guardianPhone,
    school: row.school,
    status: row.status,
    classId: row.classId,
  }));
  return { existing, classesByLabel };
}

// courseWarnings: 같은 이름인데 classdayLabel(출석반 원문)이 서로 다른 행이 있으면 알려 준다
function courseWarnings(items: CourseItem[]): string[] {
  const labelsByName = new Map<string, Set<string>>();
  for (const item of items) {
    const set = labelsByName.get(item.name) ?? new Set<string>();
    set.add(item.classdayLabel);
    labelsByName.set(item.name, set);
  }
  const warnings: string[] = [];
  for (const [name, labels] of labelsByName) {
    if (labels.size > 1) {
      warnings.push(`${name}: ${[...labels].join(", ")}`);
    }
  }
  return warnings;
}

export type PreviewCoursesResult = {
  importId: string;
  classification: CourseClassification[];
  warnings: string[];
};

export async function previewCourses(
  scope: Scope,
  input: { fileName: string; buffer: Buffer; branchId?: string },
  db: Db = defaultDb,
): Promise<PreviewCoursesResult> {
  requireManager(scope);
  const branchId = resolveBranchId(scope, input.branchId);

  const parsed = await parseSheet(input.buffer, {
    ...config.classdayImport.courses,
    requiredColumns: Object.values(config.classdayImport.courses.columns),
  });
  const items = readCourses(parsed);
  const existing = await loadCourseExisting(branchId, db);
  const classification = classifyCourses(existing, items);

  const [row] = await db
    .insert(rosterImports)
    .values({
      branchId,
      kind: "courses",
      createdBy: scope.staffId,
      fileName: input.fileName,
      rows: items,
      status: "preview",
    })
    .returning({ id: rosterImports.id });

  return { importId: row!.id, classification, warnings: courseWarnings(items) };
}

export type PreviewRosterResult =
  | { importId: string; needsSlot: true }
  | {
      importId: string;
      needsSlot: false;
      classification: RosterClassification[];
    };

export async function previewRoster(
  scope: Scope,
  input: { fileName: string; buffer: Buffer; branchId?: string },
  db: Db = defaultDb,
): Promise<PreviewRosterResult> {
  requireManager(scope);
  const branchId = resolveBranchId(scope, input.branchId);

  const parsed = await parseSheet(input.buffer, {
    ...config.classdayImport.roster,
    requiredColumns: Object.values(config.classdayImport.roster.columns),
  });
  const slot = slotFromFileName(input.fileName);

  if (!slot) {
    const [row] = await db
      .insert(rosterImports)
      .values({
        branchId,
        kind: "roster",
        createdBy: scope.staffId,
        fileName: input.fileName,
        courseSlot: null,
        mapping: { parsedRows: parsed.rows },
        rows: null,
        status: "preview",
      })
      .returning({ id: rosterImports.id });
    return { importId: row!.id, needsSlot: true };
  }

  const rosterRows = readRoster(parsed, slot);
  const { existing, classesByLabel } = await loadStudentExisting(branchId, db);
  const classification = classifyRoster(existing, rosterRows, classesByLabel);

  const [row] = await db
    .insert(rosterImports)
    .values({
      branchId,
      kind: "roster",
      createdBy: scope.staffId,
      fileName: input.fileName,
      courseSlot: slot,
      rows: rosterRows,
      status: "preview",
    })
    .returning({ id: rosterImports.id });

  return { importId: row!.id, needsSlot: false, classification };
}

async function loadPreviewImport(scope: Scope, importId: string, db: Db) {
  const [row] = await db
    .select()
    .from(rosterImports)
    .where(eq(rosterImports.id, importId))
    .limit(1);
  if (!row) {
    notFound();
  }
  if (scope.kind === "branch" && row!.branchId !== scope.branchId) {
    notFound();
  }
  if (row!.status !== "preview") {
    throw new Error("이미 반영되었거나 취소된 가져오기입니다.");
  }
  return row!;
}

export async function confirmRosterSlot(
  scope: Scope,
  importId: string,
  slot: Slot,
  db: Db = defaultDb,
): Promise<RosterClassification[]> {
  requireManager(scope);
  const importRow = await loadPreviewImport(scope, importId, db);
  if (importRow.kind !== "roster") {
    throw new Error("학생명부 가져오기가 아닙니다.");
  }
  const mapping = importRow.mapping as {
    parsedRows: Record<string, string>[];
  } | null;
  if (!mapping) {
    throw new Error("시간대 확인이 필요하지 않은 가져오기입니다.");
  }

  const rosterRows = readRoster(
    { headers: [], rows: mapping.parsedRows },
    slot,
  );
  const { existing, classesByLabel } = await loadStudentExisting(
    importRow.branchId,
    db,
  );
  const classification = classifyRoster(existing, rosterRows, classesByLabel);

  await db
    .update(rosterImports)
    .set({ courseSlot: slot, mapping: null, rows: rosterRows })
    .where(eq(rosterImports.id, importId));

  return classification;
}

export async function cancelImport(
  scope: Scope,
  importId: string,
  db: Db = defaultDb,
): Promise<void> {
  requireManager(scope);
  const importRow = await loadPreviewImport(scope, importId, db);
  await db
    .update(rosterImports)
    .set({ status: "cancelled", rows: null, mapping: null })
    .where(eq(rosterImports.id, importRow.id));
}

export type ImportPreview =
  | {
      kind: "courses";
      importId: string;
      fileName: string;
      classification: CourseClassification[];
      warnings: string[];
    }
  | {
      kind: "roster";
      importId: string;
      fileName: string;
      needsSlot: true;
    }
  | {
      kind: "roster";
      importId: string;
      fileName: string;
      needsSlot: false;
      classification: RosterClassification[];
    };

// getImportPreview: 저장해 둔 rows를 그대로 보여 주지 않고 DB 최신 상태로 분류를 다시 계산한다(캐시 금지)
export async function getImportPreview(
  scope: Scope,
  importId: string,
  db: Db = defaultDb,
): Promise<ImportPreview> {
  requireManager(scope);
  const importRow = await loadPreviewImport(scope, importId, db);

  if (importRow.kind === "courses") {
    const items = (importRow.rows ?? []) as CourseItem[];
    const existing = await loadCourseExisting(importRow.branchId, db);
    return {
      kind: "courses",
      importId,
      fileName: importRow.fileName,
      classification: classifyCourses(existing, items),
      warnings: courseWarnings(items),
    };
  }

  if (!importRow.courseSlot) {
    return {
      kind: "roster",
      importId,
      fileName: importRow.fileName,
      needsSlot: true,
    };
  }

  const rows = (importRow.rows ?? []) as RosterRow[];
  const { existing, classesByLabel } = await loadStudentExisting(
    importRow.branchId,
    db,
  );
  return {
    kind: "roster",
    importId,
    fileName: importRow.fileName,
    needsSlot: false,
    classification: classifyRoster(existing, rows, classesByLabel),
  };
}
