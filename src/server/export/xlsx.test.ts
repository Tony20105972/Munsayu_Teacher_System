import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { config } from "@/server/config";
import { writeClassdayXlsx } from "./xlsx";

const BASE_VARIABLES = {
  학생명: "김도현",
  반: "예비6 논리반 토 10:00",
  주차: "12월 2주차",
  수업: "주장과 근거",
  어휘: "85%",
  과제: "3개 중 3개 완료",
  강점: "또박또박 읽었습니다",
  보완점: "조금 더 천천히",
  링크: "https://example.com/r/abc123",
  기한: "2027년 1월 11일 (월)",
};

// rows.ts의 fillTemplate과 같은 규칙: weeklyLms를 나머지 변수 값으로 채운 것이 '문자'다
const FILLED_MESSAGE = Object.entries(BASE_VARIABLES).reduce(
  (text, [name, value]) => text.replaceAll(`{${name}}`, value),
  config.messageFormat.weeklyLms,
);

const SAMPLE_ROW: {
  name: string;
  phone: string;
  variables: Record<string, string>;
} = {
  name: "김도현 보호자",
  phone: "010-0000-0001",
  variables: { ...BASE_VARIABLES, 문자: FILLED_MESSAGE },
};

// exceljs의 Buffer 타입 선언(ArrayBuffer 확장)이 @types/node의 Buffer와 어긋나 생기는 캐스트
async function loadWorkbook(buffer: Buffer): Promise<ExcelJS.Workbook> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(
    buffer as unknown as Parameters<typeof workbook.xlsx.load>[0],
  );
  return workbook;
}

describe("export: writeClassdayXlsx", () => {
  it("4행 C~M에 변수 이름 11개, 5행부터 값을 채운다", async () => {
    const buffer = await writeClassdayXlsx(config.classdayExport, "weekly", [
      SAMPLE_ROW,
    ]);
    const workbook = await loadWorkbook(buffer);
    const sheet = workbook.getWorksheet(config.classdayExport.sheet)!;

    const headerRow = sheet.getRow(config.classdayExport.headerRow);
    const variables = config.classdayExport.weekly.variables;
    expect(variables).toHaveLength(11);
    variables.forEach((name, i) => {
      expect(headerRow.getCell(3 + i).value).toBe(name);
    });

    const dataRow = sheet.getRow(config.classdayExport.startRow);
    expect(dataRow.getCell("A").value).toBe(SAMPLE_ROW.name);
    expect(dataRow.getCell("B").value).toBe(SAMPLE_ROW.phone);
    variables.forEach((name, i) => {
      expect(dataRow.getCell(3 + i).value).toBe(SAMPLE_ROW.variables[name]);
    });
  });

  it("C열 '문자'가 나머지 열로 message-format의 weeklyLms를 채운 것과 같다", async () => {
    const buffer = await writeClassdayXlsx(config.classdayExport, "weekly", [
      SAMPLE_ROW,
    ]);
    const workbook = await loadWorkbook(buffer);
    const sheet = workbook.getWorksheet(config.classdayExport.sheet)!;
    const dataRow = sheet.getRow(config.classdayExport.startRow);

    expect(dataRow.getCell("C").value).toBe(FILLED_MESSAGE);
  });

  it("칸 안 줄바꿈을 그대로 유지한다", async () => {
    const buffer = await writeClassdayXlsx(config.classdayExport, "weekly", [
      SAMPLE_ROW,
    ]);
    const workbook = await loadWorkbook(buffer);
    const sheet = workbook.getWorksheet(config.classdayExport.sheet)!;
    const text = sheet.getRow(config.classdayExport.startRow).getCell("C")
      .value as string;
    expect(text).toContain("\n");
  });

  it("1~3행 안내 문구와 B열 텍스트 서식을 그대로 유지한다", async () => {
    const original = new ExcelJS.Workbook();
    await original.xlsx.readFile(config.classdayExport.templateFile);
    const originalSheet = original.getWorksheet(config.classdayExport.sheet)!;

    const buffer = await writeClassdayXlsx(config.classdayExport, "weekly", [
      SAMPLE_ROW,
    ]);
    const workbook = await loadWorkbook(buffer);
    const sheet = workbook.getWorksheet(config.classdayExport.sheet)!;

    for (const row of [1, 2, 3]) {
      expect(sheet.getCell(`B${row}`).value).toBe(
        originalSheet.getCell(`B${row}`).value,
      );
    }
    expect(sheet.getCell("B5").numFmt).toBe(originalSheet.getCell("B5").numFmt);
    expect(
      typeof sheet.getRow(config.classdayExport.startRow).getCell("B").value,
    ).toBe("string");
  });

  it("변수가 15개를 넘으면 오류를 던진다", async () => {
    const tooMany = {
      ...config.classdayExport,
      weekly: {
        messageVariable: "문자",
        variables: Array.from({ length: 16 }, (_, i) => `변수${i + 1}`),
      },
    };
    await expect(
      writeClassdayXlsx(tooMany, "weekly", [SAMPLE_ROW]),
    ).rejects.toThrow();
  });
});
