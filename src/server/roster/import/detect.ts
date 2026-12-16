import type ExcelJS from "exceljs";
import { config } from "@/server/config";
import { headerRowTexts } from "./parse";

export type DetectedKind = "courses" | "roster";

export type DetectedSheet = {
  kind: DetectedKind;
  sheetName: string;
  headerRow: number;
  headers: string[];
};

// detectColumns로 지정한 열 이름이 모두 있는 시트/행을 과정 현황 또는 학생명부로 본다.
// 파일 이름, 시트 이름은 보지 않는다. 열 순서와 선택 열 유무는 상관없다.
export class UnknownWorkbookKindError extends Error {
  readonly missingCourses: string[];
  readonly missingRoster: string[];

  constructor(missingCourses: string[], missingRoster: string[]) {
    const detail = [
      missingCourses.length > 0
        ? `과정 현황에 없는 열: ${missingCourses.join(", ")}`
        : null,
      missingRoster.length > 0
        ? `학생명부에 없는 열: ${missingRoster.join(", ")}`
        : null,
    ]
      .filter((part): part is string => part !== null)
      .join(" / ");
    super(
      detail
        ? `클래스데이 과정 현황이나 학생명부 파일이 아닙니다. (${detail})`
        : "클래스데이 과정 현황이나 학생명부 파일이 아닙니다.",
    );
    this.name = "UnknownWorkbookKindError";
    this.missingCourses = missingCourses;
    this.missingRoster = missingRoster;
  }
}

function requiredHeaderNames(kind: DetectedKind): string[] {
  const cfg = config.classdayImport[kind];
  const columns = cfg.columns as Record<string, string>;
  return cfg.detectColumns.map((key) => columns[key]!);
}

export function detectSheet(workbook: ExcelJS.Workbook): DetectedSheet {
  const headerSearchRows = config.classdayImport.headerSearchRows;
  const coursesRequired = requiredHeaderNames("courses");
  const rosterRequired = requiredHeaderNames("roster");

  let bestMissingCourses = coursesRequired;
  let bestMissingRoster = rosterRequired;

  for (const worksheet of workbook.worksheets) {
    for (let headerRow = 1; headerRow <= headerSearchRows; headerRow++) {
      const headers = headerRowTexts(worksheet, headerRow);
      if (headers.length === 0) continue;

      const missingCourses = coursesRequired.filter(
        (name) => !headers.includes(name),
      );
      if (missingCourses.length === 0) {
        return {
          kind: "courses",
          sheetName: worksheet.name,
          headerRow,
          headers,
        };
      }
      const missingRoster = rosterRequired.filter(
        (name) => !headers.includes(name),
      );
      if (missingRoster.length === 0) {
        return {
          kind: "roster",
          sheetName: worksheet.name,
          headerRow,
          headers,
        };
      }

      if (missingCourses.length < bestMissingCourses.length) {
        bestMissingCourses = missingCourses;
      }
      if (missingRoster.length < bestMissingRoster.length) {
        bestMissingRoster = missingRoster;
      }
    }
  }

  throw new UnknownWorkbookKindError(bestMissingCourses, bestMissingRoster);
}
