import { readFile } from "node:fs/promises";
import path from "node:path";
import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { loadWorkbook } from "./parse";
import { detectSheet, UnknownWorkbookKindError } from "./detect";

async function loadFixture(name: string): Promise<ExcelJS.Workbook> {
  const buffer = await readFile(
    path.resolve(process.cwd(), "fixtures/classday", name),
  );
  return loadWorkbook(buffer);
}

describe("detectSheet", () => {
  it("시트 이름이 Sheet1이어도 열 구성으로 과정 현황을 알아본다", async () => {
    const workbook = await loadFixture("classday-courses-sheet1.sample.xlsx");
    const result = detectSheet(workbook);
    expect(result.kind).toBe("courses");
    expect(result.sheetName).toBe("Sheet1");
    expect(result.headerRow).toBe(1);
  });

  it("기본 출석반 열이 없어도 학생명부로 알아본다", async () => {
    const workbook = await loadFixture(
      "classday-roster-no-baseclass.sample.xlsx",
    );
    const result = detectSheet(workbook);
    expect(result.kind).toBe("roster");
    expect(result.headers).not.toContain("기본 출석반");
  });

  it("머리글이 1행이 아니라 2행에 있어도 찾는다", async () => {
    const workbook = await loadFixture(
      "classday-roster-header-row2.sample.xlsx",
    );
    const result = detectSheet(workbook);
    expect(result.kind).toBe("roster");
    expect(result.headerRow).toBe(2);
  });

  it("과정 현황도 학생명부도 아니면 찾지 못한 열을 담아 오류를 낸다", async () => {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("설문");
    sheet.addRow(["이름", "응답"]);
    sheet.addRow(["김가짜", "좋음"]);

    expect(() => detectSheet(workbook)).toThrow(UnknownWorkbookKindError);
    try {
      detectSheet(workbook);
      expect.fail("오류가 나야 한다");
    } catch (error) {
      expect(error).toBeInstanceOf(UnknownWorkbookKindError);
      const unknown = error as UnknownWorkbookKindError;
      expect(unknown.missingCourses).toContain("과정 분류");
      expect(unknown.missingRoster).toContain("보호자 HP");
      expect(unknown.message).toMatch(/클래스데이 과정 현황이나 학생명부/);
    }
  });
});
