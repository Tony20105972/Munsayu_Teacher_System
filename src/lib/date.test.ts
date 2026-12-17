import { describe, expect, it } from "vitest";
import {
  classDatesAround,
  defaultEnrollmentStartDate,
  formatKoreanDate,
  todayInSeoul,
  weekLabel,
} from "./date";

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

describe("weekLabel", () => {
  it("12월 19일은 12월 3주차", () => {
    expect(weekLabel(new Date(2026, 11, 19))).toBe("12월 3주차");
  });

  it("1일은 1주차", () => {
    expect(weekLabel(new Date(2026, 11, 1))).toBe("12월 1주차");
  });

  it("31일은 5주차", () => {
    expect(weekLabel(new Date(2026, 11, 31))).toBe("12월 5주차");
  });
});

describe("classDatesAround", () => {
  it("요일이 같은 날짜만 주 단위로 모은다", () => {
    const today = new Date(2026, 11, 16); // 수요일
    const dates = classDatesAround(3, today, 1, 1);
    expect(dates.map((d) => d.getDay())).toEqual([3, 3, 3]);
    expect(dates.map((d) => d.getDate())).toEqual([9, 16, 23]);
  });

  it("오늘이 그 요일이 아니면 가장 가까운 지난 요일을 기준으로 삼는다", () => {
    const today = new Date(2026, 11, 18); // 금요일, 기준 요일은 수요일(3)
    const dates = classDatesAround(3, today, 0, 0);
    expect(dates.map((d) => d.getDate())).toEqual([16]);
  });

  it("기본값은 지난 8주 + 다음 1주, 총 10개", () => {
    const today = new Date(2026, 11, 16);
    expect(classDatesAround(3, today)).toHaveLength(10);
  });
});

describe("defaultEnrollmentStartDate", () => {
  it("목요일에 올리면 반 요일(토요일)의 지난 토요일로 잡는다", () => {
    const thursday = new Date(2026, 2, 5); // 2026-03-05, 목요일
    expect(defaultEnrollmentStartDate(6, thursday)).toBe("2026-02-28");
  });

  it("오늘이 반 요일이면 오늘로 잡는다", () => {
    const saturday = new Date(2026, 1, 28); // 2026-02-28, 토요일
    expect(defaultEnrollmentStartDate(6, saturday)).toBe("2026-02-28");
  });

  it("반 요일을 모르면(새 반) 오늘에서 7일 전으로 잡는다", () => {
    const thursday = new Date(2026, 2, 5);
    expect(defaultEnrollmentStartDate(null, thursday)).toBe("2026-02-26");
  });
});
