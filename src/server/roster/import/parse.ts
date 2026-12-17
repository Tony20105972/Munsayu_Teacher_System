import * as XLSX from "xlsx";
import iconv from "iconv-lite";

export type SheetGrid = {
  name: string;
  rows: string[][];
};

const SUPPORTED_SPREADSHEET_EXT = new Set(["xlsx", "xls", "xlsm"]);

export async function loadWorkbookGrids(
  buffer: Buffer,
  fileName: string,
): Promise<SheetGrid[]> {
  const ext = fileName.toLowerCase().split(".").pop() ?? "";

  if (ext === "csv") {
    return [csvToGrid(decodeCsvBuffer(buffer))];
  }

  if (SUPPORTED_SPREADSHEET_EXT.has(ext)) {
    const workbook = XLSX.read(buffer, { type: "buffer" });
    return workbook.SheetNames.map((name) => ({
      name,
      rows: sheetToGrid(workbook.Sheets[name]!),
    }));
  }

  throw new Error(
    "지원하지 않는 파일 형식입니다. xlsx, xls, csv 파일만 올릴 수 있습니다.",
  );
}

export function decodeCsvBuffer(buffer: Buffer): string {
  const bytes =
    buffer.length >= 3 &&
    buffer[0] === 0xef &&
    buffer[1] === 0xbb &&
    buffer[2] === 0xbf
      ? buffer.subarray(3)
      : buffer;
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return iconv.decode(bytes, "cp949");
  }
}

function csvToGrid(text: string): SheetGrid {
  const workbook = XLSX.read(text, { type: "string" });
  const name = workbook.SheetNames[0]!;
  return { name, rows: sheetToGrid(workbook.Sheets[name]!) };
}

function sheetToGrid(sheet: XLSX.WorkSheet): string[][] {
  const raw = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: "",
    raw: false,
    blankrows: false,
  });
  return raw.map((row) => row.map((cell) => cellToString(cell)));
}

export function cellToString(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).trim();
}
