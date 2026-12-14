import { describe, expect, it } from "vitest";
import { formatKoreanDate, todayInSeoul } from "./date";

describe("formatKoreanDate", () => {
  it("연, 월, 일, 요일을 한국어로 표기한다", () => {
    expect(formatKoreanDate(new Date(2026, 11, 19))).toBe(
      "2026년 12월 19일 (토)",
    );
  });
});

describe("todayInSeoul", () => {
  it("Date를 돌려준다", () => {
    expect(todayInSeoul()).toBeInstanceOf(Date);
  });
});
