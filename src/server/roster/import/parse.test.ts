import { describe, expect, it } from "vitest";
import iconv from "iconv-lite";
import * as XLSX from "xlsx";
import { decodeCsvBuffer, loadWorkbookGrids } from "./parse";

describe("decodeCsvBuffer", () => {
  it("UTF-8 바이트를 그대로 읽는다", () => {
    const text = "이름,전화\n김철수,010-0000-0011\n";
    expect(decodeCsvBuffer(Buffer.from(text, "utf8"))).toBe(text);
  });

  it("UTF-8 BOM을 제거하고 읽는다", () => {
    const text = "이름,전화\n김철수,010-0000-0011\n";
    const withBom = Buffer.concat([
      Buffer.from([0xef, 0xbb, 0xbf]),
      Buffer.from(text, "utf8"),
    ]);
    expect(decodeCsvBuffer(withBom)).toBe(text);
  });

  it("CP949로 인코딩된 바이트는 CP949로 디코드한다", () => {
    const text = "이름,전화\n김철수,010-0000-0011\n";
    const cp949Bytes = iconv.encode(text, "cp949");
    expect(decodeCsvBuffer(cp949Bytes)).toBe(text);
  });
});

describe("loadWorkbookGrids", () => {
  it("csv 파일을 한 시트의 그리드로 만든다", async () => {
    const buffer = Buffer.from(
      "이름,전화번호\n김철수,010-0000-0011\n박영희,010-0000-0022\n",
      "utf8",
    );
    const grids = await loadWorkbookGrids(buffer, "명단.csv");
    expect(grids).toHaveLength(1);
    expect(grids[0]!.rows).toEqual([
      ["이름", "전화번호"],
      ["김철수", "010-0000-0011"],
      ["박영희", "010-0000-0022"],
    ]);
  });

  it("CP949 csv 파일도 읽는다", async () => {
    const text = "이름,전화번호\n김철수,010-0000-0011\n";
    const buffer = iconv.encode(text, "cp949");
    const grids = await loadWorkbookGrids(Buffer.from(buffer), "명단.csv");
    expect(grids[0]!.rows[0]).toEqual(["이름", "전화번호"]);
    expect(grids[0]!.rows[1]).toEqual(["김철수", "010-0000-0011"]);
  });

  it("xlsx 파일의 모든 시트를 읽는다", async () => {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.aoa_to_sheet([
        ["이름", "전화번호"],
        ["김철수", "010-0000-0011"],
      ]),
      "Sheet1",
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.aoa_to_sheet([["메모"], ["버릴 시트"]]),
      "Sheet2",
    );
    const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
    const grids = await loadWorkbookGrids(buffer, "명단.xlsx");
    expect(grids).toHaveLength(2);
    expect(grids[0]!.name).toBe("Sheet1");
    expect(grids[0]!.rows).toEqual([
      ["이름", "전화번호"],
      ["김철수", "010-0000-0011"],
    ]);
    expect(grids[1]!.rows).toEqual([["메모"], ["버릴 시트"]]);
  });

  it("지원하지 않는 확장자는 오류를 던진다", async () => {
    await expect(
      loadWorkbookGrids(Buffer.from(""), "명단.pdf"),
    ).rejects.toThrow(/xlsx, xls, csv/);
  });
});
