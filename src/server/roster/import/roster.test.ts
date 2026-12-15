import { readFile } from "node:fs/promises";
import path from "node:path";
import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { config } from "@/server/config";
import { parseSheet } from "./parse";
import { classifyRoster, readRoster, type StudentExisting } from "./roster";
import type { Slot } from "./slot";

const FIXTURE_PATH = path.resolve(
  process.cwd(),
  "fixtures/classday/classday-roster-sat-10_00-13_00.sample.xlsx",
);
const SLOT: Slot = { day: "토", start: "10:00", end: "13:00" };

async function loadParsed() {
  const buffer = await readFile(FIXTURE_PATH);
  return parseSheet(buffer, {
    sheet: config.classdayImport.roster.sheet,
    headerRow: config.classdayImport.roster.headerRow,
  });
}

describe("readRoster", () => {
  it("기본 출석반 + 요일 + 시작 시간으로 반 열쇠를 만든다", async () => {
    const parsed = await loadParsed();
    const rows = readRoster(parsed, SLOT);

    expect(rows[0]!.classKey).toBe("예비6 논리반 토 10:00");
    expect(rows.at(-1)!.classKey).toBe("예비5 논리반 토 10:00");
  });

  it("퇴반은 left로 바뀐다", async () => {
    const parsed = await loadParsed();
    const rows = readRoster(parsed, SLOT);

    const left = rows.find((row) => row.name === "오가짜");
    expect(left?.status).toBe("left");
    const enrolled = rows.find((row) => row.name === "김민준");
    expect(enrolled?.status).toBe("enrolled");
  });

  it("메모 열을 읽지 않는다", async () => {
    const parsed = await loadParsed();
    const rows = readRoster(parsed, SLOT);

    for (const row of rows) {
      expect(Object.keys(row)).not.toContain("과정 메모");
      expect(Object.keys(row)).not.toContain("학생 메모");
    }
  });

  it("머리글이 config와 다르면 오류", async () => {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet(config.classdayImport.roster.sheet);
    sheet.addRow(["상태", "이름", "학교"]);
    sheet.addRow(["수강중", "김가짜", "가짜초등학교"]);
    const buffer = Buffer.from(await workbook.xlsx.writeBuffer());

    await expect(
      parseSheet(buffer, {
        sheet: config.classdayImport.roster.sheet,
        headerRow: config.classdayImport.roster.headerRow,
        requiredColumns: Object.values(config.classdayImport.roster.columns),
      }),
    ).rejects.toThrow(/기본 출석반|보호자 HP/);
  });
});

describe("classifyRoster", () => {
  it("모르는 상태는 오류 행이 된다", () => {
    const rows = [
      {
        name: "김가짜",
        school: "가짜초등학교",
        statusRaw: "보류",
        status: null,
        guardianPhoneRaw: "010-0000-0001",
        guardianPhone: "01000000001",
        classKey: "예비6 논리반 토 10:00",
      },
    ];
    const result = classifyRoster([], rows, {
      "예비6 논리반 토 10:00": "class-1",
    });
    expect(result[0]).toMatchObject({ kind: "error", reason: "모르는 상태" });
  });

  it("이름 없음, 휴대폰 형식, 없는 반도 오류로 분류한다", () => {
    const base = {
      school: null,
      statusRaw: "수강중",
      status: "enrolled",
    };
    const rows = [
      {
        ...base,
        name: "",
        guardianPhoneRaw: "",
        guardianPhone: null,
        classKey: "예비6 논리반 토 10:00",
      },
      {
        ...base,
        name: "김가짜",
        guardianPhoneRaw: "123",
        guardianPhone: null,
        classKey: "예비6 논리반 토 10:00",
      },
      {
        ...base,
        name: "김가짜",
        guardianPhoneRaw: "010-0000-0001",
        guardianPhone: "01000000001",
        classKey: "없는 반 토 10:00",
      },
    ];
    const result = classifyRoster([], rows, {
      "예비6 논리반 토 10:00": "class-1",
    });
    expect(result.map((r) => (r.kind === "error" ? r.reason : r.kind))).toEqual(
      ["이름 없음", "휴대폰 형식", "없는 반"],
    );
  });

  it("같은 지점 + 이름 + 보호자 HP로 같은 학생을 찾아 add, update, same을 나눈다", () => {
    const existing: StudentExisting[] = [
      {
        id: "s1",
        name: "김가짜",
        guardianPhone: "01000000001",
        school: "가짜초등학교",
        status: "enrolled",
        classId: "class-1",
      },
    ];
    const classesByLabel = { "예비6 논리반 토 10:00": "class-1" };
    const rows = [
      {
        name: "김가짜",
        school: "가짜초등학교",
        statusRaw: "수강중",
        status: "enrolled",
        guardianPhoneRaw: "010-0000-0001",
        guardianPhone: "01000000001",
        classKey: "예비6 논리반 토 10:00",
      },
      {
        name: "이새것",
        school: "가짜초등학교",
        statusRaw: "수강중",
        status: "enrolled",
        guardianPhoneRaw: "010-0000-0002",
        guardianPhone: "01000000002",
        classKey: "예비6 논리반 토 10:00",
      },
      {
        name: "김가짜",
        school: "샘플초등학교",
        statusRaw: "수강중",
        status: "enrolled",
        guardianPhoneRaw: "010-0000-0001",
        guardianPhone: "01000000001",
        classKey: "예비6 논리반 토 10:00",
      },
    ];

    const result = classifyRoster(existing, rows, classesByLabel);
    expect(result[0]!.kind).toBe("same");
    expect(result[1]!.kind).toBe("add");
    expect(result[2]!.kind).toBe("update");
  });
});
