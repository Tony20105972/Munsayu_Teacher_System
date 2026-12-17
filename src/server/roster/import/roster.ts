import { maskExample } from "@/lib/mask";
import { extractMobile, looksMaskedPhone } from "@/lib/phone";
import { config } from "@/server/config";
import type { Scope } from "@/server/auth/types";
import type { SheetGrid } from "./parse";

type RosterImportConfig = typeof config.rosterImport;

export type ColumnPreview = {
  index: number;
  header: string;
  examples: string[];
};

export type PhoneDiagnostic = {
  masked: boolean; // 가려진 값(*, ●, x)이 섞여 있었다
  message: string; // 자동으로 못 찾은 이유를 사람이 읽을 문장
};

export type ColumnDetectionResult = {
  sheetIndex: number;
  sheetName: string;
  headerRowIndex: number; // -1이면 헤더 행 없음(시트 전체가 데이터)
  status: "auto" | "ambiguous" | "skip";
  nameColumn: number | null; // 가장 그럴듯한 값, skip일 때만 null
  phoneColumn: number | null; // 가장 그럴듯한 값, 전화 열이 없으면 null
  nameCandidates: number[]; // 길이 > 1일 때만 채움 (사람이 골라야 함)
  phoneCandidates: number[]; // 길이 > 1일 때만 채움. 자동 후보가 없어도
  // phoneDiagnostic이 있으면(전화로 보이는 열이 있는데 못 읽음) 모든 열을 담아
  // 사람이 고를 수 있게 한다
  columnPreview: ColumnPreview[]; // status === "ambiguous"일 때만 채움
  phoneDiagnostic: PhoneDiagnostic | null;
};

export function detectColumns(
  grids: SheetGrid[],
  cfg: RosterImportConfig = config.rosterImport,
): ColumnDetectionResult[] {
  return grids.map((grid, sheetIndex) =>
    detectSheetColumns(grid, sheetIndex, cfg),
  );
}

function detectSheetColumns(
  grid: SheetGrid,
  sheetIndex: number,
  cfg: RosterImportConfig,
): ColumnDetectionResult {
  const maxHeaderRow = Math.min(cfg.headerSearchRows, grid.rows.length);
  let headerRowIndex = -1;
  let nameColsByHeader: number[] = [];

  for (let r = 0; r < maxHeaderRow; r++) {
    const row = grid.rows[r] ?? [];
    const matches = row
      .map((cell, i) => ({ text: cell.trim(), i }))
      .filter(({ text }) => {
        if (!text) return false;
        if (cfg.nameHeaderExcludeKeywords.some((k) => text.includes(k)))
          return false;
        return cfg.nameHeaderKeywords.some((k) => text.includes(k));
      })
      .map(({ i }) => i);
    if (matches.length > 0) {
      headerRowIndex = r;
      nameColsByHeader = matches;
      break;
    }
  }

  const dataStart = headerRowIndex >= 0 ? headerRowIndex + 1 : 0;
  const dataRows = grid.rows.slice(dataStart);
  const columnCount = Math.max(0, ...grid.rows.map((row) => row.length));

  const nameCandidates =
    headerRowIndex >= 0
      ? nameColsByHeader
      : candidatesAboveThreshold(
          columnRatios(dataRows, columnCount, (v) => isHangulName(v, cfg)),
          cfg.majorityThreshold,
        );

  if (nameCandidates.length === 0) {
    return {
      sheetIndex,
      sheetName: grid.name,
      headerRowIndex,
      status: "skip",
      nameColumn: null,
      phoneColumn: null,
      nameCandidates: [],
      phoneCandidates: [],
      columnPreview: [],
      phoneDiagnostic: null,
    };
  }

  const phoneCandidatesAll = candidatesAboveThreshold(
    columnRatios(dataRows, columnCount, (v) => extractMobile(v) !== null),
    cfg.majorityThreshold,
  );

  let phoneColumn: number | null = null;
  let phoneCandidates: number[] = [];
  let phoneDiagnostic: PhoneDiagnostic | null = null;
  if (phoneCandidatesAll.length === 1) {
    phoneColumn = phoneCandidatesAll[0]!;
  } else if (phoneCandidatesAll.length > 1) {
    const headerRow =
      headerRowIndex >= 0 ? (grid.rows[headerRowIndex] ?? []) : [];
    const priority = phoneCandidatesAll.filter((i) =>
      cfg.guardianPriorityKeywords.some((k) =>
        (headerRow[i] ?? "").includes(k),
      ),
    );
    if (priority.length === 1) {
      phoneColumn = priority[0]!;
    } else {
      phoneCandidates = priority.length > 0 ? priority : phoneCandidatesAll;
      phoneColumn = phoneCandidates[0]!;
    }
  } else {
    // 자동 후보가 없다 — 전화로 보이는 열인데(머리글 키워드, 가려진 값) 못 읽은
    // 것인지 본다. 그런 열이 있으면 모든 열을 사람이 고를 수 있게 넘긴다
    const headerRow =
      headerRowIndex >= 0 ? (grid.rows[headerRowIndex] ?? []) : [];
    const failure = phoneFailureDiagnostic(
      dataRows,
      headerRow,
      columnCount,
      cfg,
    );
    if (failure) {
      phoneCandidates = Array.from({ length: columnCount }, (_, i) => i);
      phoneDiagnostic = failure;
    }
  }

  const nameColumn = nameCandidates[0]!;
  const nameNeedsPicker = nameCandidates.length > 1;
  const phoneNeedsPicker = phoneCandidates.length > 1;
  const ambiguous = nameNeedsPicker || phoneNeedsPicker;

  const headerRow =
    headerRowIndex >= 0 ? (grid.rows[headerRowIndex] ?? []) : [];
  const previewIndexes = ambiguous
    ? Array.from(
        new Set([
          ...(nameNeedsPicker ? nameCandidates : []),
          ...(phoneNeedsPicker ? phoneCandidates : []),
        ]),
      )
    : [];

  return {
    sheetIndex,
    sheetName: grid.name,
    headerRowIndex,
    status: ambiguous ? "ambiguous" : "auto",
    nameColumn,
    phoneColumn,
    nameCandidates: nameNeedsPicker ? nameCandidates : [],
    phoneCandidates: phoneNeedsPicker ? phoneCandidates : [],
    columnPreview: previewIndexes.map((i) => ({
      index: i,
      header: headerRow[i] || `열 ${i + 1}`,
      examples: dataRows.slice(0, 3).map((row) => maskExample(row[i] ?? "")),
    })),
    phoneDiagnostic,
  };
}

// phoneFailureDiagnostic: 자동으로 전화 열을 못 찾았을 때, 전화로 보이는 열이
// 있었는지(머리글에 전화 관련 키워드, 또는 가려진 값 비율)를 살펴 이유를 만든다.
// 그런 열이 전혀 없으면(진짜로 전화 열이 없는 파일) null — 이때는 지금처럼
// 조용히 "전화 없음"으로 둔다.
function phoneFailureDiagnostic(
  dataRows: string[][],
  headerRow: string[],
  columnCount: number,
  cfg: RosterImportConfig,
): PhoneDiagnostic | null {
  const candidates: Array<{
    index: number;
    header: string;
    total: number;
    success: number;
    masked: number;
  }> = [];
  for (let c = 0; c < columnCount; c++) {
    const values = dataRows.map((row) => (row[c] ?? "").trim()).filter(Boolean);
    if (values.length === 0) continue;
    const header = (headerRow[c] ?? "").trim();
    const headerLooksPhone = cfg.nameHeaderExcludeKeywords.some((k) =>
      header.includes(k),
    );
    const success = values.filter((v) => extractMobile(v) !== null).length;
    const masked = values.filter((v) => looksMaskedPhone(v)).length;
    const successRatio = success / values.length;
    if (successRatio >= cfg.majorityThreshold) continue; // 이미 자동 후보였을 값
    if (!headerLooksPhone && masked === 0 && success === 0) continue; // 전화와 무관해 보이는 열
    candidates.push({
      index: c,
      header,
      total: values.length,
      success,
      masked,
    });
  }
  if (candidates.length === 0) return null;

  const chosen =
    candidates.find((c) =>
      cfg.guardianPriorityKeywords.some((k) => c.header.includes(k)),
    ) ?? candidates[0]!;
  const masked = chosen.masked > 0;
  const headerLabel = chosen.header || `열 ${chosen.index + 1}`;
  const message = masked
    ? "이 파일은 전화번호가 가려져 있습니다. 클래스데이에서 번호 전체가 보이게 내려받아 주세요."
    : `${headerLabel} 열: 값 ${chosen.total}개 중 휴대전화로 읽힌 것 ${chosen.success}개`;
  return { masked, message };
}

function columnRatios(
  dataRows: string[][],
  columnCount: number,
  predicate: (value: string) => boolean,
): number[] {
  const ratios: number[] = [];
  for (let c = 0; c < columnCount; c++) {
    const values = dataRows.map((row) => (row[c] ?? "").trim()).filter(Boolean);
    ratios.push(
      values.length === 0 ? 0 : values.filter(predicate).length / values.length,
    );
  }
  return ratios;
}

function candidatesAboveThreshold(
  ratios: number[],
  threshold: number,
): number[] {
  return ratios
    .map((ratio, index) => ({ ratio, index }))
    .filter(({ ratio }) => ratio >= threshold)
    .map(({ index }) => index);
}

function isHangulName(value: string, cfg: RosterImportConfig): boolean {
  const length = [...value].length;
  if (length < cfg.nameLengthMin || length > cfg.nameLengthMax) return false;
  return /^[가-힣]+$/.test(value);
}

export type ExtractedRow = {
  sheetName: string;
  name: string;
  guardianPhoneRaw: string;
  guardianPhone: string | null;
};

export function extractRows(
  grids: SheetGrid[],
  detections: ColumnDetectionResult[],
): ExtractedRow[] {
  const rows: ExtractedRow[] = [];
  grids.forEach((grid, i) => {
    const d = detections[i];
    // ambiguous 시트는 사람이 열을 고르기 전까지 뽑지 않는다
    if (!d || d.status !== "auto" || d.nameColumn === null) return;
    const dataStart = d.headerRowIndex >= 0 ? d.headerRowIndex + 1 : 0;
    for (const row of grid.rows.slice(dataStart)) {
      const name = (row[d.nameColumn] ?? "").trim();
      if (!name) continue;
      const guardianPhoneRaw =
        d.phoneColumn !== null ? (row[d.phoneColumn] ?? "").trim() : "";
      rows.push({
        sheetName: grid.name,
        name,
        guardianPhoneRaw,
        guardianPhone: guardianPhoneRaw
          ? extractMobile(guardianPhoneRaw)
          : null,
      });
    }
  });
  return rows;
}

// StudentExisting: 같은 지점의 학생 한 명 + 현재 수강 중인(end_date 없는) 반 하나를
// 나타내는 행. 학생이 여러 반에 동시 수강 중이면 같은 학생이 여러 행으로 온다
// (classId만 다름) — classifyRows는 그 중 선택한 반과 일치하는 행이 있는지만 본다.
export type StudentExisting = {
  id: string;
  name: string;
  guardianPhone: string | null;
  classId: string | null;
};

export type RowClassification =
  | { kind: "confirm"; row: ExtractedRow }
  | { kind: "add"; row: ExtractedRow; existingStudentId: string | null }
  | { kind: "same"; row: ExtractedRow; existingStudentId: string }
  | { kind: "blocked"; row: ExtractedRow };

// classifyRows: 전화번호가 없거나 형식이 틀리면 항상 confirm("확인 필요", 이름만으로
// 추가 가능). 유효한 전화번호는 지점+이름+보호자 전화로 기존 학생을 찾아, 고른 반에
// 이미 수강 중이면 same, 아니면 add(기존 학생이면 수강만 새로 만듦).
// 강사가 올린 파일이면, 매칭된 기존 학생이 강사의 담당 반이 아닌 다른 반에도 있으면
// blocked로 가린다 — 아니면 강사가 다른 강사 반 학생을 자기 파일에 끼워 넣어 반을
// 옮기거나, "추가/그대로" 표시만으로 그 학생이 존재한다는 사실을 알아낼 수 있다.
export function classifyRows(
  existing: StudentExisting[],
  rows: ExtractedRow[],
  classId: string,
  scope: Scope,
): RowClassification[] {
  return rows.map((row) => {
    if (!row.guardianPhone) {
      return { kind: "confirm", row };
    }
    const matches = existing.filter(
      (s) => s.name === row.name && s.guardianPhone === row.guardianPhone,
    );
    if (matches.length === 0) {
      return { kind: "add", row, existingStudentId: null };
    }
    if (
      scope.kind === "teacher" &&
      matches.some(
        (m) =>
          m.classId &&
          m.classId !== classId &&
          !scope.classIds.includes(m.classId),
      )
    ) {
      return { kind: "blocked", row };
    }
    const alreadyEnrolled = matches.some((m) => m.classId === classId);
    return alreadyEnrolled
      ? { kind: "same", row, existingStudentId: matches[0]!.id }
      : { kind: "add", row, existingStudentId: matches[0]!.id };
  });
}
