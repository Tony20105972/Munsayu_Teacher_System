import { describe, expect, it } from "vitest";
import { slotFromFileName } from "./slot";

describe("slotFromFileName", () => {
  it("클래스데이 파일 이름에서 요일, 시작, 끝 시간을 읽는다", () => {
    expect(slotFromFileName("토요일10_0013_00_학생명부_1.xlsx")).toEqual({
      day: "토",
      start: "10:00",
      end: "13:00",
    });
  });

  it("한 자리 시간도 두 자리로 맞춘다", () => {
    expect(slotFromFileName("월요일9_0012_00_학생명부_1.xlsx")).toEqual({
      day: "월",
      start: "09:00",
      end: "12:00",
    });
  });

  it("시작과 끝 시간 사이에 '-'가 있어도 읽는다", () => {
    expect(slotFromFileName("토요일10_00-13_00_학생명부_1.xlsx")).toEqual({
      day: "토",
      start: "10:00",
      end: "13:00",
    });
  });

  it("시작과 끝 시간 사이에 '~'가 있어도 읽는다", () => {
    expect(slotFromFileName("토요일10_00~13_00_학생명부_1.xlsx")).toEqual({
      day: "토",
      start: "10:00",
      end: "13:00",
    });
  });

  it("못 읽는 이름이면 null", () => {
    expect(slotFromFileName("학생명부.xlsx")).toBeNull();
  });
});
