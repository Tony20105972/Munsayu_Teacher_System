import { and, eq, isNull } from "drizzle-orm";
import { notFound } from "next/navigation";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { config } from "@/server/config";
import { assertClass } from "@/server/auth/scope";
import type { Scope } from "@/server/auth/types";
import { db as defaultDb } from "@/server/db/client";
import {
  classes,
  enrollments,
  guardians,
  rosterImports,
  students,
} from "@/server/db/schema";
import { detectSheet } from "./detect";
import { loadWorkbook, rowsFromSheet } from "./parse";
import {
  classifyCourses,
  readCourses,
  type CourseClassification,
  type CourseExisting,
  type CourseItem,
} from "./courses";
import {
  classKeyFor,
  classifyRoster,
  readRoster,
  type RosterClassification,
  type RosterRow,
  type StudentExisting,
} from "./roster";
import { slotFromFileName, type Slot } from "./slot";
import { WEEKDAY_MAP } from "./weekday";

type Db = PgDatabase<PgQueryResultHKT>;

export type ClassChoice =
  | { kind: "existing"; classId: string }
  | { kind: "new"; name: string; track: "논리반" | "독해반" };

// hasBaseClassColumn: 학생명부에 '기본 출석반' 열이 있었는지. 없으면 classChoice로
// 사람이 고르거나 새로 만든 반 하나를 파일 전체에 연결한다.
export type RosterSlot = Slot & {
  hasBaseClassColumn: boolean;
  classChoice?: ClassChoice;
};

// PENDING_NEW_CLASS_ID: classChoice가 "new"일 때, 아직 만들지 않은 반을 미리보기에서
// 표시하기 위한 자리표시자. 실제 쓰기(apply)에서는 쓰지 않고 그때 진짜 반을 만든다.
const PENDING_NEW_CLASS_ID = "pending-new-class";

export type ClassCandidate = { id: string; label: string };

function requireManagerForCourses(scope: Scope): void {
  if (scope.kind === "teacher") {
    throw new Error(
      "과정 현황은 관리자만 올릴 수 있습니다. 학생명부 파일을 올려 주세요.",
    );
  }
}

function resolveBranchId(scope: Scope, branchId?: string): string {
  if (scope.kind === "all") {
    if (!branchId) {
      throw new Error("지점을 선택해야 합니다.");
    }
    return branchId;
  }
  return scope.branchId;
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

async function loadClassCandidates(
  scope: Scope,
  branchId: string,
  slot: Slot,
  db: Db,
): Promise<ClassCandidate[]> {
  const weekday = WEEKDAY_MAP[slot.day];
  if (weekday === undefined) return [];
  const rows = await db
    .select({
      id: classes.id,
      name: classes.name,
      classdayLabel: classes.classdayLabel,
      startTime: classes.startTime,
    })
    .from(classes)
    .where(
      and(
        eq(classes.branchId, branchId),
        eq(classes.weekday, weekday),
        eq(classes.active, true),
      ),
    );
  const atSlot = rows.filter(
    (row) => (row.startTime?.slice(0, 5) ?? null) === slot.start,
  );
  const visible =
    scope.kind === "teacher"
      ? atSlot.filter((row) => scope.classIds.includes(row.id))
      : atSlot;
  return visible.map((row) => ({
    id: row.id,
    label: row.classdayLabel ?? row.name,
  }));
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

// pickRosterColumns: 시간대 확인 전 미리보기 단계에 보관하는 원본 행에서
// 학생명부로 쓰는 열만 남긴다. 학생 본인 전화번호, 과정/학생 메모 등은
// config의 columns에 없으므로 여기서 걸러져 preview 단계 동안 DB에 남지 않는다
function pickRosterColumns(
  rows: Record<string, string>[],
): Record<string, string>[] {
  const columns = config.classdayImport.roster.columns as Record<
    string,
    string
  >;
  const allowed = new Set(Object.values(columns));
  return rows.map((row) => {
    const picked: Record<string, string> = {};
    for (const key of allowed) {
      if (key in row) picked[key] = row[key]!;
    }
    return picked;
  });
}

// restrictRosterToScope: 강사는 이름+보호자 연락처로 매칭된 기존 학생이 지금
// 담당 반에 없으면 그 행을 볼 수 없다(미리보기 단계부터). 그대로 두면 교사가
// 자기 파일에 다른 반 학생 행을 끼워 넣어 "변경/그대로"로 뜨는지만 보고도
// 그 학생이 다른 반에 있다는 사실과 현재 상태를 알아낼 수 있다(apply.ts의
// 반영 단계 검사와 짝을 이룸)
function restrictRosterToScope(
  scope: Scope,
  classification: RosterClassification[],
): RosterClassification[] {
  if (scope.kind !== "teacher") return classification;
  return classification.map((entry) => {
    if (entry.kind !== "update" && entry.kind !== "same") return entry;
    if (!entry.existing.classId) return entry;
    if (scope.classIds.includes(entry.existing.classId)) return entry;
    return { kind: "error", row: entry.row, reason: "다른 반 소속 학생" };
  });
}

function rosterClassesByLabel(
  base: Record<string, string>,
  slot: RosterSlot,
): Record<string, string> {
  if (slot.hasBaseClassColumn || !slot.classChoice) {
    return base;
  }
  const sentinelKey = classKeyFor("", slot);
  const classId =
    slot.classChoice.kind === "existing"
      ? slot.classChoice.classId
      : PENDING_NEW_CLASS_ID;
  return { ...base, [sentinelKey]: classId };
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
      stage: "needsSlot";
      prefill: Slot | null;
    }
  | {
      kind: "roster";
      importId: string;
      fileName: string;
      stage: "needsClassChoice";
      slot: Slot;
      candidates: ClassCandidate[];
    }
  | {
      kind: "roster";
      importId: string;
      fileName: string;
      stage: "ready";
      classification: RosterClassification[];
    };

export async function previewImport(
  scope: Scope,
  input: { fileName: string; buffer: Buffer; branchId?: string },
  db: Db = defaultDb,
): Promise<ImportPreview> {
  const branchId = resolveBranchId(scope, input.branchId);
  const workbook = await loadWorkbook(input.buffer);
  const detected = detectSheet(workbook);

  if (detected.kind === "courses") {
    requireManagerForCourses(scope);
    const parsed = rowsFromSheet(workbook, {
      sheet: detected.sheetName,
      headerRow: detected.headerRow,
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

    return {
      kind: "courses",
      importId: row!.id,
      fileName: input.fileName,
      classification,
      warnings: courseWarnings(items),
    };
  }

  const parsed = rowsFromSheet(workbook, {
    sheet: detected.sheetName,
    headerRow: detected.headerRow,
  });
  const hasBaseClassColumn = detected.headers.includes(
    config.classdayImport.roster.columns.baseClass,
  );

  const [row] = await db
    .insert(rosterImports)
    .values({
      branchId,
      kind: "roster",
      createdBy: scope.staffId,
      fileName: input.fileName,
      courseSlot: null,
      mapping: {
        parsedRows: pickRosterColumns(parsed.rows),
        hasBaseClassColumn,
      },
      rows: null,
      status: "preview",
    })
    .returning({ id: rosterImports.id });

  return {
    kind: "roster",
    importId: row!.id,
    fileName: input.fileName,
    stage: "needsSlot",
    prefill: slotFromFileName(input.fileName),
  };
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
  if (scope.kind !== "all" && row!.branchId !== scope.branchId) {
    notFound();
  }
  // 강사는 자신이 올린 가져오기만 이어서 볼 수 있다. 같은 지점 다른 강사의
  // importId를 알아도 그걸로 진행/취소/반영할 수 없다
  if (scope.kind === "teacher" && row!.createdBy !== scope.staffId) {
    notFound();
  }
  if (row!.status !== "preview") {
    throw new Error("이미 반영되었거나 취소된 가져오기입니다.");
  }
  return row!;
}

// confirmRosterSlot: 파일 이름에서 읽었어도 사람이 요일/시작/끝을 확인해야 넘어간다.
export async function confirmRosterSlot(
  scope: Scope,
  importId: string,
  slot: Slot,
  db: Db = defaultDb,
): Promise<ImportPreview> {
  const importRow = await loadPreviewImport(scope, importId, db);
  if (importRow.kind !== "roster") {
    throw new Error("학생명부 가져오기가 아닙니다.");
  }
  const mapping = importRow.mapping as {
    parsedRows: Record<string, string>[];
    hasBaseClassColumn: boolean;
  } | null;
  if (!mapping) {
    throw new Error("시간대 확인이 필요하지 않은 가져오기입니다.");
  }

  const rosterSlot: RosterSlot = {
    ...slot,
    hasBaseClassColumn: mapping.hasBaseClassColumn,
  };

  if (!mapping.hasBaseClassColumn) {
    await db
      .update(rosterImports)
      .set({ courseSlot: rosterSlot })
      .where(eq(rosterImports.id, importId));
    const candidates = await loadClassCandidates(
      scope,
      importRow.branchId,
      slot,
      db,
    );
    return {
      kind: "roster",
      importId,
      fileName: importRow.fileName,
      stage: "needsClassChoice",
      slot,
      candidates,
    };
  }

  const rosterRows = readRoster(
    { headers: [], rows: mapping.parsedRows },
    slot,
  );
  const { existing, classesByLabel } = await loadStudentExisting(
    importRow.branchId,
    db,
  );
  const classification = restrictRosterToScope(
    scope,
    classifyRoster(existing, rosterRows, classesByLabel),
  );

  await db
    .update(rosterImports)
    .set({ courseSlot: rosterSlot, mapping: null, rows: rosterRows })
    .where(eq(rosterImports.id, importId));

  return {
    kind: "roster",
    importId,
    fileName: importRow.fileName,
    stage: "ready",
    classification,
  };
}

// confirmRosterClassChoice: '기본 출석반' 열이 없는 파일에서, 고른(또는 새로 입력한)
// 반 하나를 파일 전체 학생에게 연결한다. 실제로 반을 만드는 일은 apply에서 한다.
export async function confirmRosterClassChoice(
  scope: Scope,
  importId: string,
  choice: ClassChoice,
  db: Db = defaultDb,
): Promise<ImportPreview> {
  const importRow = await loadPreviewImport(scope, importId, db);
  if (importRow.kind !== "roster") {
    throw new Error("학생명부 가져오기가 아닙니다.");
  }
  const storedSlot = importRow.courseSlot as RosterSlot | null;
  const mapping = importRow.mapping as {
    parsedRows: Record<string, string>[];
    hasBaseClassColumn: boolean;
  } | null;
  if (!storedSlot || !mapping || storedSlot.hasBaseClassColumn) {
    throw new Error("반 선택이 필요하지 않은 가져오기입니다.");
  }
  if (choice.kind === "existing") {
    await assertClass(scope, choice.classId, db);
  } else if (choice.kind === "new" && !choice.name.trim()) {
    throw new Error("새 반 이름을 입력하세요.");
  }

  const slot: Slot = {
    day: storedSlot.day,
    start: storedSlot.start,
    end: storedSlot.end,
  };
  const rosterSlot: RosterSlot = {
    ...slot,
    hasBaseClassColumn: false,
    classChoice: choice,
  };
  const rosterRows = readRoster(
    { headers: [], rows: mapping.parsedRows },
    slot,
  );
  const { existing, classesByLabel } = await loadStudentExisting(
    importRow.branchId,
    db,
  );
  const classification = restrictRosterToScope(
    scope,
    classifyRoster(
      existing,
      rosterRows,
      rosterClassesByLabel(classesByLabel, rosterSlot),
    ),
  );

  await db
    .update(rosterImports)
    .set({ courseSlot: rosterSlot, mapping: null, rows: rosterRows })
    .where(eq(rosterImports.id, importId));

  return {
    kind: "roster",
    importId,
    fileName: importRow.fileName,
    stage: "ready",
    classification,
  };
}

export async function cancelImport(
  scope: Scope,
  importId: string,
  db: Db = defaultDb,
): Promise<void> {
  const importRow = await loadPreviewImport(scope, importId, db);
  await db
    .update(rosterImports)
    .set({ status: "cancelled", rows: null, mapping: null })
    .where(eq(rosterImports.id, importRow.id));
}

// getImportPreview: 저장해 둔 rows를 그대로 보여 주지 않고 DB 최신 상태로 분류를 다시 계산한다(캐시 금지)
export async function getImportPreview(
  scope: Scope,
  importId: string,
  db: Db = defaultDb,
): Promise<ImportPreview> {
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

  const storedSlot = importRow.courseSlot as RosterSlot | null;
  if (!storedSlot) {
    return {
      kind: "roster",
      importId,
      fileName: importRow.fileName,
      stage: "needsSlot",
      prefill: slotFromFileName(importRow.fileName),
    };
  }
  if (!storedSlot.hasBaseClassColumn && !storedSlot.classChoice) {
    const candidates = await loadClassCandidates(
      scope,
      importRow.branchId,
      storedSlot,
      db,
    );
    return {
      kind: "roster",
      importId,
      fileName: importRow.fileName,
      stage: "needsClassChoice",
      slot: storedSlot,
      candidates,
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
    stage: "ready",
    classification: restrictRosterToScope(
      scope,
      classifyRoster(
        existing,
        rows,
        rosterClassesByLabel(classesByLabel, storedSlot),
      ),
    ),
  };
}
