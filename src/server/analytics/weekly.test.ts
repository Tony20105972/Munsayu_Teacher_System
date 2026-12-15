import { describe, expect, it } from "vitest";
import { compareWeeks, homeworkSummary, vocabPercent } from "./weekly";

describe("vocabPercent", () => {
  it("반올림한다", () => {
    expect(vocabPercent(7, 20)).toBe(35);
    expect(vocabPercent(2, 3)).toBe(67);
  });

  it("0점이면 0", () => {
    expect(vocabPercent(0, 20)).toBe(0);
  });

  it("만점이면 100", () => {
    expect(vocabPercent(20, 20)).toBe(100);
  });
});

describe("homeworkSummary", () => {
  const due = [{ id: "a1" }, { id: "a2" }, { id: "a3" }];

  it("완료한 과제 수와 전체 수를 센다", () => {
    const statuses = [
      { assignmentId: "a1", done: true },
      { assignmentId: "a2", done: false },
    ];
    expect(homeworkSummary(due, statuses)).toEqual({ done: 1, total: 3 });
  });

  it("상태 행이 없으면 미완료로 센다", () => {
    expect(homeworkSummary(due, [])).toEqual({ done: 0, total: 3 });
  });
});

describe("compareWeeks", () => {
  it("올랐으면 up", () => {
    expect(compareWeeks(80, 60)).toEqual({ kind: "up", diff: 20 });
  });

  it("내렸으면 down", () => {
    expect(compareWeeks(60, 80)).toEqual({ kind: "down", diff: -20 });
  });

  it("같으면 same", () => {
    expect(compareWeeks(70, 70)).toEqual({ kind: "same", diff: 0 });
  });

  it("둘 중 하나라도 null이면 none", () => {
    expect(compareWeeks(null, 70)).toEqual({ kind: "none", diff: 0 });
    expect(compareWeeks(70, null)).toEqual({ kind: "none", diff: 0 });
    expect(compareWeeks(null, null)).toEqual({ kind: "none", diff: 0 });
  });
});
