import { and, eq, isNull } from "drizzle-orm";
import { notFound } from "next/navigation";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { defaultEnrollmentStartDate, todayInSeoul } from "@/lib/date";
import { maskExample } from "@/lib/mask";
import { extractMobile } from "@/lib/phone";
import { config } from "@/server/config";
import { assertClass, classCondition } from "@/server/auth/scope";
import type { Scope } from "@/server/auth/types";
import { db as defaultDb } from "@/server/db/client";
import {
  classes,
  enrollments,
  guardians,
  rosterImports,
  students,
} from "@/server/db/schema";
import { loadWorkbookGrids, type SheetGrid } from "./parse";
import {
  classifyRows,
  detectColumns,
  extractRows,
  type ColumnDetectionResult,
  type ExtractedRow,
  type PhoneDiagnostic,
  type RowClassification,
  type StudentExisting,
} from "./roster";

type Db = PgDatabase<PgQueryResultHKT>;

export type ClassChoice =
  { kind: "existing"; classId: string } | { kind: "new"; name: string };

// 아직 실제로 만들지 않은 새 반을 미리보기에서 가리키는 자리표시자.
// apply.ts에서 실제 반을 만든 뒤 진짜 classId로 바꾼다.
const PENDING_NEW_CLASS_ID = "pending-new-class";

export type ClassCandidate = { id: string; label: string };

export type ColumnOption = {
  index: number;
  header: string;
  examples: string[];
};

export type PendingColumnSheet = {
  sheetIndex: number;
  sheetName: string;
  nameOptions: ColumnOption[];
  phoneOptions: ColumnOption[];
  phoneDiagnostic: PhoneDiagnostic | null;
};

// PendingSheetData: columns 단계 동안 DB에 보관하는 최소 데이터. 후보로 뽑힌 열과
// 이미 자동으로 정해진 이름/전화 열의 값·머리글만 담는다 — 메모, 학교처럼 후보도
// 아니고 자동으로 정해지지도 않은 열은 애초에 들어오지 않는다. 자동으로 정해진
// 열도 담아 두는 이유: 전화만(또는 이름만) 모호해도 사람이 고른 적 없는 다른 쪽
// 열의 값을 confirmColumns에서 그대로 쓸 수 있어야 한다.
type PendingSheetData = {
  sheetIndex: number;
  sheetName: string;
  nameColumn: number;
  phoneColumn: number | null;
  nameCandidates: number[];
  phoneCandidates: number[];
  phoneDiagnostic: PhoneDiagnostic | null;
  headers: Record<string, string>; // key: column index
  columnValues: Record<string, string[]>; // key: column index, 데이터 행 값 전체
};

export type ImportPreview =
  | {
      importId: string;
      fileName: string;
      stage: "columns";
      sheets: PendingColumnSheet[];
    }
  | {
      importId: string;
      fileName: string;
      stage: "class";
      candidates: ClassCandidate[];
    }
  | {
      importId: string;
      fileName: string;
      stage: "ready";
      rows: RowClassification[];
      defaultStartDate: string;
    };

export type ColumnChoiceInput = {
  sheetIndex: number;
  nameColumn: number;
  phoneColumn: number | null;
};

function resolveBranchId(scope: Scope, branchId?: string): string {
  if (scope.kind === "all") {
    if (!branchId) {
      throw new Error("지점을 선택해야 합니다.");
    }
    return branchId;
  }
  return scope.branchId;
}

function headerTextFor(
  grid: SheetGrid,
  headerRowIndex: number,
  index: number,
): string {
  if (headerRowIndex < 0) return `열 ${index + 1}`;
  return grid.rows[headerRowIndex]?.[index] || `열 ${index + 1}`;
}

function columnValuesFor(
  grid: SheetGrid,
  headerRowIndex: number,
  index: number,
): string[] {
  const dataStart = headerRowIndex >= 0 ? headerRowIndex + 1 : 0;
  return grid.rows.slice(dataStart).map((row) => row[index] ?? "");
}

// buildPendingSheets: ambiguous로 판정된 시트만 columns 단계로 넘긴다. auto/skip
// 시트는 여기 들어오지 않는다(이미 뽑혔거나 건너뛴 시트).
function buildPendingSheets(
  grids: SheetGrid[],
  detections: ColumnDetectionResult[],
): PendingSheetData[] {
  const pending: PendingSheetData[] = [];
  detections.forEach((d, i) => {
    if (d.status !== "ambiguous") return;
    const grid = grids[i]!;
    const indexes = Array.from(
      new Set(
        [
          ...d.nameCandidates,
          ...d.phoneCandidates,
          d.nameColumn,
          d.phoneColumn,
        ].filter((index): index is number => index !== null),
      ),
    );
    const headers: Record<string, string> = {};
    const columnValues: Record<string, string[]> = {};
    for (const index of indexes) {
      headers[String(index)] = headerTextFor(grid, d.headerRowIndex, index);
      columnValues[String(index)] = columnValuesFor(
        grid,
        d.headerRowIndex,
        index,
      );
    }
    pending.push({
      sheetIndex: d.sheetIndex,
      sheetName: d.sheetName,
      nameColumn: d.nameColumn!,
      phoneColumn: d.phoneColumn,
      nameCandidates: d.nameCandidates,
      phoneCandidates: d.phoneCandidates,
      phoneDiagnostic: d.phoneDiagnostic,
      headers,
      columnValues,
    });
  });
  return pending;
}

function toOptions(sheet: PendingSheetData, indexes: number[]): ColumnOption[] {
  return indexes.map((index) => ({
    index,
    header: sheet.headers[String(index)] ?? `열 ${index + 1}`,
    examples: (sheet.columnValues[String(index)] ?? [])
      .slice(0, 3)
      .map(maskExample),
  }));
}

// 어느 한쪽만 모호해도 시트 전체가 columns 단계로 온다. 모호하지 않은 쪽은
// 고를 후보가 없으니, 이미 자동으로 정한 열을 그대로 선택지 하나로 보여 준다.
function toPendingColumnSheet(sheet: PendingSheetData): PendingColumnSheet {
  const nameOptions =
    sheet.nameCandidates.length > 0
      ? toOptions(sheet, sheet.nameCandidates)
      : toOptions(sheet, [sheet.nameColumn]);
  const phoneOptions =
    sheet.phoneCandidates.length > 0
      ? toOptions(sheet, sheet.phoneCandidates)
      : sheet.phoneColumn !== null
        ? toOptions(sheet, [sheet.phoneColumn])
        : [];
  return {
    sheetIndex: sheet.sheetIndex,
    sheetName: sheet.sheetName,
    nameOptions,
    phoneOptions,
    phoneDiagnostic: sheet.phoneDiagnostic,
  };
}

async function loadExistingStudents(
  branchId: string,
  db: Db,
): Promise<StudentExisting[]> {
  return db
    .select({
      id: students.id,
      name: students.name,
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
}

async function loadClassCandidates(
  scope: Scope,
  branchId: string,
  db: Db,
): Promise<ClassCandidate[]> {
  const rows = await db
    .select({ id: classes.id, name: classes.name })
    .from(classes)
    .where(
      and(
        eq(classes.branchId, branchId),
        eq(classes.active, true),
        classCondition(scope, classes.id, db),
      ),
    );
  return rows.map((row) => ({ id: row.id, label: row.name }));
}

async function loadImportRow(scope: Scope, importId: string, db: Db) {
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
  // 강사는 자신이 올린 가져오기만 이어서 볼 수 있다
  if (scope.kind === "teacher" && row!.createdBy !== scope.staffId) {
    notFound();
  }
  if (row!.status !== "preview") {
    throw new Error("이미 반영되었거나 취소된 가져오기입니다.");
  }
  return row!;
}

async function buildClassStage(
  importId: string,
  fileName: string,
  scope: Scope,
  branchId: string,
  db: Db,
): Promise<ImportPreview> {
  const candidates = await loadClassCandidates(scope, branchId, db);
  return { importId, fileName, stage: "class", candidates };
}

async function defaultStartDateFor(
  classChoice: ClassChoice,
  db: Db,
): Promise<string> {
  // 새로 만드는 반의 요일은 아직 의미가 없는 기본값이라 '요일 모름'으로 다룬다
  let weekday: number | null = null;
  if (classChoice.kind === "existing") {
    const [row] = await db
      .select({ weekday: classes.weekday })
      .from(classes)
      .where(eq(classes.id, classChoice.classId))
      .limit(1);
    weekday = row?.weekday ?? null;
  }
  return defaultEnrollmentStartDate(weekday, todayInSeoul());
}

async function buildReadyStage(
  importId: string,
  fileName: string,
  branchId: string,
  rows: ExtractedRow[],
  classChoice: ClassChoice,
  scope: Scope,
  db: Db,
): Promise<ImportPreview> {
  const existing = await loadExistingStudents(branchId, db);
  const classId =
    classChoice.kind === "existing"
      ? classChoice.classId
      : PENDING_NEW_CLASS_ID;
  return {
    importId,
    fileName,
    stage: "ready",
    rows: classifyRows(existing, rows, classId, scope),
    defaultStartDate: await defaultStartDateFor(classChoice, db),
  };
}

export async function previewImport(
  scope: Scope,
  input: { fileName: string; buffer: Buffer; branchId?: string },
  db: Db = defaultDb,
): Promise<ImportPreview> {
  const branchId = resolveBranchId(scope, input.branchId);
  const grids = await loadWorkbookGrids(input.buffer, input.fileName);
  const detections = detectColumns(grids, config.rosterImport);

  if (detections.every((d) => d.status === "skip")) {
    throw new Error("이름 열을 찾지 못했습니다. 파일을 확인해 주세요.");
  }

  const rows = extractRows(grids, detections);
  const pendingSheets = buildPendingSheets(grids, detections);

  const [inserted] = await db
    .insert(rosterImports)
    .values({
      branchId,
      kind: "roster",
      createdBy: scope.staffId,
      fileName: input.fileName,
      courseSlot: null,
      mapping: pendingSheets.length > 0 ? { sheets: pendingSheets } : null,
      rows,
      status: "preview",
    })
    .returning({ id: rosterImports.id });
  const importId = inserted!.id;

  if (pendingSheets.length > 0) {
    return {
      importId,
      fileName: input.fileName,
      stage: "columns",
      sheets: pendingSheets.map(toPendingColumnSheet),
    };
  }

  return buildClassStage(importId, input.fileName, scope, branchId, db);
}

// confirmColumns: columns 단계에 남아 있던 시트마다 사람이 고른 이름/전화 열로
// 최종 추출해 rows에 합친다. mapping은 비운다.
export async function confirmColumns(
  scope: Scope,
  importId: string,
  choices: ColumnChoiceInput[],
  db: Db = defaultDb,
): Promise<ImportPreview> {
  const importRow = await loadImportRow(scope, importId, db);
  const mapping = importRow.mapping as { sheets: PendingSheetData[] } | null;
  if (!mapping) {
    throw new Error("열 선택이 필요하지 않은 가져오기입니다.");
  }

  const existingRows = (importRow.rows ?? []) as ExtractedRow[];
  const newRows: ExtractedRow[] = [];
  for (const sheet of mapping.sheets) {
    const choice = choices.find((c) => c.sheetIndex === sheet.sheetIndex);
    if (!choice) {
      throw new Error(`${sheet.sheetIndex + 1}번째 시트의 열을 골라 주세요.`);
    }
    const nameValues = sheet.columnValues[String(choice.nameColumn)];
    if (!nameValues) {
      throw new Error("이름 열을 다시 골라 주세요.");
    }
    const phoneValues =
      choice.phoneColumn !== null
        ? sheet.columnValues[String(choice.phoneColumn)]
        : undefined;
    nameValues.forEach((rawName, i) => {
      const name = rawName.trim();
      if (!name) return;
      const guardianPhoneRaw = (phoneValues?.[i] ?? "").trim();
      newRows.push({
        sheetName: sheet.sheetName,
        name,
        guardianPhoneRaw,
        guardianPhone: guardianPhoneRaw
          ? extractMobile(guardianPhoneRaw)
          : null,
      });
    });
  }

  const rows = [...existingRows, ...newRows];
  await db
    .update(rosterImports)
    .set({ mapping: null, rows })
    .where(eq(rosterImports.id, importId));

  return buildClassStage(
    importId,
    importRow.fileName,
    scope,
    importRow.branchId,
    db,
  );
}

// confirmClass: 고른(또는 새로 입력한) 반을 저장해 두고 ready 단계 분류를 보여 준다.
// 실제 반 생성은 apply에서 한다.
export async function confirmClass(
  scope: Scope,
  importId: string,
  choice: ClassChoice,
  db: Db = defaultDb,
): Promise<ImportPreview> {
  const importRow = await loadImportRow(scope, importId, db);
  if (choice.kind === "existing") {
    await assertClass(scope, choice.classId, db);
  } else if (!choice.name.trim()) {
    throw new Error("새 반 이름을 입력하세요.");
  }

  await db
    .update(rosterImports)
    .set({ courseSlot: choice })
    .where(eq(rosterImports.id, importId));

  const rows = (importRow.rows ?? []) as ExtractedRow[];
  return buildReadyStage(
    importId,
    importRow.fileName,
    importRow.branchId,
    rows,
    choice,
    scope,
    db,
  );
}

export async function cancelImport(
  scope: Scope,
  importId: string,
  db: Db = defaultDb,
): Promise<void> {
  const importRow = await loadImportRow(scope, importId, db);
  await db
    .update(rosterImports)
    .set({ status: "cancelled", rows: null, mapping: null })
    .where(eq(rosterImports.id, importRow.id));
}

// getImportPreview: 저장된 rows를 그대로 보여 주지 않고 DB 최신 상태로 분류를 다시 계산한다(캐시 금지)
export async function getImportPreview(
  scope: Scope,
  importId: string,
  db: Db = defaultDb,
): Promise<ImportPreview> {
  const importRow = await loadImportRow(scope, importId, db);
  const mapping = importRow.mapping as { sheets: PendingSheetData[] } | null;
  if (mapping) {
    return {
      importId,
      fileName: importRow.fileName,
      stage: "columns",
      sheets: mapping.sheets.map(toPendingColumnSheet),
    };
  }

  const choice = importRow.courseSlot as ClassChoice | null;
  if (!choice) {
    return buildClassStage(
      importId,
      importRow.fileName,
      scope,
      importRow.branchId,
      db,
    );
  }

  const rows = (importRow.rows ?? []) as ExtractedRow[];
  return buildReadyStage(
    importId,
    importRow.fileName,
    importRow.branchId,
    rows,
    choice,
    scope,
    db,
  );
}
