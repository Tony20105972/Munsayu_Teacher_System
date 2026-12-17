import { readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { config } from "@/server/config";
import { loadWorkbookGrids } from "./parse";
import { detectColumns, extractRows } from "./roster";

const FIXTURES_DIR = path.join(process.cwd(), "fixtures", "roster");

async function importFixture(fileName: string) {
  const buffer = await readFile(path.join(FIXTURES_DIR, fileName));
  const grids = await loadWorkbookGrids(buffer, fileName);
  const detections = detectColumns(grids, config.rosterImport);
  const rows = extractRows(grids, detections);
  return { detections, rows };
}

describe("명단 fixture 가져오기", () => {
  it("title-row: 위에 제목 행이 있어도 이름/전화를 뽑는다", async () => {
    const { detections, rows } = await importFixture("title-row.sample.xlsx");
    expect(detections[0]!.status).toBe("auto");
    expect(detections[0]!.headerRowIndex).toBe(1);
    expect(rows.map((r) => r.name)).toEqual(["김민준", "이서연", "박도윤"]);
    expect(rows.every((r) => r.guardianPhone !== null)).toBe(true);
  });

  it("header-row3: 머리글이 3행째여도 찾는다", async () => {
    const { detections, rows } = await importFixture("header-row3.sample.xlsx");
    expect(detections[0]!.status).toBe("auto");
    expect(detections[0]!.headerRowIndex).toBe(2);
    expect(rows.map((r) => r.name)).toEqual(["최지우", "정하은"]);
  });

  it("header-seongmyeong: 열 이름이 '성명'이어도 이름 열로 본다", async () => {
    const { detections, rows } = await importFixture(
      "header-seongmyeong.sample.xlsx",
    );
    expect(detections[0]!.status).toBe("auto");
    expect(rows.map((r) => r.name)).toEqual(["한서준", "오은우"]);
    expect(rows.map((r) => r.guardianPhone)).toEqual([
      "01000000031",
      "01000000032",
    ]);
  });

  it("two-phone-columns: 전화 열이 둘이면 보호자 열을 우선한다", async () => {
    const { detections, rows } = await importFixture(
      "two-phone-columns.sample.xlsx",
    );
    expect(detections[0]!.status).toBe("auto");
    expect(detections[0]!.phoneColumn).toBe(2);
    expect(rows.map((r) => r.guardianPhone)).toEqual([
      "01000000041",
      "01000000042",
    ]);
  });

  it("cp949 csv: CP949로 인코딩된 csv도 읽는다", async () => {
    const { rows } = await importFixture("cp949.sample.csv");
    expect(rows.map((r) => r.name)).toEqual(["윤서아", "조은찬"]);
    expect(rows.map((r) => r.guardianPhone)).toEqual([
      "01000000051",
      "01000000052",
    ]);
  });

  it("numeric-phone: 숫자로 저장돼 앞의 0이 빠진 전화번호 열도 읽는다", async () => {
    const { detections, rows } = await importFixture(
      "numeric-phone.sample.xlsx",
    );
    expect(detections[0]!.status).toBe("auto");
    expect(detections[0]!.phoneColumn).toBe(1);
    expect(rows.map((r) => r.guardianPhone)).toEqual([
      "01000000091",
      "01000000092",
    ]);
  });
});
