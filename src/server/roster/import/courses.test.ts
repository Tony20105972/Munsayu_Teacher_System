import { readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { config } from "@/server/config";
import { classifyCourses, readCourses, type CourseExisting } from "./courses";
import { parseSheet } from "./parse";

const FIXTURE_PATH = path.resolve(
  process.cwd(),
  "fixtures/classday/classday-courses.sample.xlsx",
);

describe("readCourses", () => {
  it("출석반이 빈 행은 건너뛰고 반 4개를 읽는다", async () => {
    const buffer = await readFile(FIXTURE_PATH);
    const parsed = await parseSheet(buffer, {
      sheet: config.classdayImport.courses.sheet,
      headerRow: config.classdayImport.courses.headerRow,
    });

    const items = readCourses(parsed);
    expect(items).toHaveLength(4);
  });

  it("이름, 요일, 시간, 끝 시간, track을 읽는다", async () => {
    const buffer = await readFile(FIXTURE_PATH);
    const parsed = await parseSheet(buffer, {
      sheet: config.classdayImport.courses.sheet,
      headerRow: config.classdayImport.courses.headerRow,
    });

    const items = readCourses(parsed);
    const first = items.find(
      (item) => item.classdayLabel === "예비5 논리반 토 10:00",
    );
    expect(first).toEqual({
      name: "예비5 논리반",
      weekday: 6,
      startTime: "10:00",
      endTime: "13:00",
      grade: "초4",
      track: "논리반",
      classdayLabel: "예비5 논리반 토 10:00",
    });

    const dokhae = items.find(
      (item) => item.classdayLabel === "예비6 독해 토 18:00",
    );
    expect(dokhae).toMatchObject({
      name: "예비6 독해",
      weekday: 6,
      startTime: "18:00",
      endTime: "21:00",
      grade: "초5",
      track: "독해반",
    });
  });
});

describe("classifyCourses", () => {
  it("기존에 없으면 add, classdayLabel이 같고 내용이 같으면 same, 다르면 update", () => {
    const existing: CourseExisting[] = [
      {
        classdayLabel: "예비5 논리반 토 10:00",
        name: "예비5 논리반",
        weekday: 6,
        startTime: "10:00",
        endTime: "13:00",
        grade: "초4",
        track: "논리반",
      },
      {
        classdayLabel: "예비6 논리반 토 10:00",
        name: "예비6 논리반",
        weekday: 6,
        startTime: "10:00",
        endTime: "13:00",
        grade: "초4",
        track: "논리반",
      },
    ];
    const items = [
      {
        name: "예비5 논리반",
        weekday: 6,
        startTime: "10:00",
        endTime: "13:00",
        grade: "초4",
        track: "논리반",
        classdayLabel: "예비5 논리반 토 10:00",
      },
      {
        name: "예비6 논리반",
        weekday: 6,
        startTime: "10:00",
        endTime: "13:00",
        grade: "초5",
        track: "논리반",
        classdayLabel: "예비6 논리반 토 10:00",
      },
      {
        name: "예비7 논리반",
        weekday: 6,
        startTime: "10:00",
        endTime: "13:00",
        grade: "초6",
        track: "논리반",
        classdayLabel: "예비7 논리반 토 10:00",
      },
    ];

    const result = classifyCourses(existing, items);
    expect(result[0]!.kind).toBe("same");
    expect(result[1]).toMatchObject({
      kind: "update",
      changes: { grade: "초5" },
    });
    expect(result[2]!.kind).toBe("add");
  });
});
