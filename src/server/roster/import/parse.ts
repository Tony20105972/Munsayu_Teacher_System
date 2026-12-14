import ExcelJS from "exceljs";

export type ParsedSheet = {
  headers: string[];
  rows: Record<string, string>[];
};

export async function parseSheet(
  buffer: Buffer,
  opts: { sheet: string; headerRow: number; requiredColumns?: string[] },
): Promise<ParsedSheet> {
  const workbook = new ExcelJS.Workbook();
  // exceljs의 Buffer 타입 선언(ArrayBuffer 확장)이 @types/node의 Buffer와 어긋나 생기는 캐스트
  await workbook.xlsx.load(
    buffer as unknown as Parameters<typeof workbook.xlsx.load>[0],
  );
  const worksheet = workbook.getWorksheet(opts.sheet);
  if (!worksheet) {
    throw new Error(`시트 '${opts.sheet}'를 찾을 수 없습니다.`);
  }

  const headerRowValues = worksheet.getRow(opts.headerRow).values as unknown[];
  const headers: string[] = [];
  for (const value of headerRowValues) {
    const text = cellToString(value);
    if (text) headers.push(text);
  }

  if (opts.requiredColumns) {
    const missing = opts.requiredColumns.filter(
      (col) => !headers.includes(col),
    );
    if (missing.length > 0) {
      throw new Error(`머리글에 없는 열: ${missing.join(", ")}`);
    }
  }

  const rows: Record<string, string>[] = [];
  worksheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    if (rowNumber <= opts.headerRow) return;
    const values = row.values as unknown[];
    const record: Record<string, string> = {};
    let hasValue = false;
    headerRowValues.forEach((headerValue, index) => {
      const header = cellToString(headerValue);
      if (!header) return;
      const text = cellToString(values[index]);
      record[header] = text;
      if (text) hasValue = true;
    });
    if (hasValue) rows.push(record);
  });

  return { headers, rows };
}

function cellToString(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "object") {
    const rich = value as {
      richText?: { text: string }[];
      text?: string;
      result?: unknown;
    };
    if (Array.isArray(rich.richText)) {
      return rich.richText
        .map((part) => part.text)
        .join("")
        .trim();
    }
    if (typeof rich.text === "string") return rich.text.trim();
    if ("result" in rich) return cellToString(rich.result);
    return String(value).trim();
  }
  return String(value).trim();
}
