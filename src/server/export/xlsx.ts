import "server-only";
import ExcelJS from "exceljs";
import type { config } from "@/server/config";

type ClassdayExportConfig = typeof config.classdayExport;

export type ClassdayRow = {
  name: string;
  phone: string;
  variables: Record<string, string>;
};

function columnNumber(letter: string): number {
  let n = 0;
  for (const ch of letter) {
    n = n * 26 + (ch.charCodeAt(0) - "A".charCodeAt(0) + 1);
  }
  return n;
}

// 원본 양식(SMS수신자)을 그대로 열어 머리글과 값 칸만 채운다. 1~3행 안내 문구, 서식, 검사 규칙은 건드리지 않는다
export async function writeClassdayXlsx(
  exportConfig: ClassdayExportConfig,
  kind: "weekly" | "monthly",
  rows: ClassdayRow[],
): Promise<Buffer> {
  const variables = exportConfig[kind].variables;
  if (variables.length > exportConfig.maxVariables) {
    throw new Error(`변수는 최대 ${exportConfig.maxVariables}개입니다.`);
  }

  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(exportConfig.templateFile);
  const sheet = workbook.getWorksheet(exportConfig.sheet);
  if (!sheet) {
    throw new Error(`시트 '${exportConfig.sheet}'를 찾을 수 없습니다.`);
  }

  const startCol = columnNumber(exportConfig.variableStartColumn);
  const headerRow = sheet.getRow(exportConfig.headerRow);
  variables.forEach((name, i) => {
    headerRow.getCell(startCol + i).value = name;
  });
  headerRow.commit();

  rows.forEach((row, index) => {
    const line = sheet.getRow(exportConfig.startRow + index);
    line.getCell(exportConfig.recipient.nameColumn).value = row.name;
    line.getCell(exportConfig.recipient.phoneColumn).value = row.phone;
    variables.forEach((name, i) => {
      line.getCell(startCol + i).value = row.variables[name] ?? "";
    });
    line.commit();
  });

  return Buffer.from(await workbook.xlsx.writeBuffer());
}
