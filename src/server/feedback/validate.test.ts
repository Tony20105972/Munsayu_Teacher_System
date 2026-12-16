import { describe, expect, it } from "vitest";
import { validateFeedback, validateFeedbackDraft } from "./validate";

describe("validateFeedback", () => {
  it("빈 칸이면 empty", () => {
    const { ok, issues } = validateFeedback("  ", { field: "strength" });
    expect(ok).toBe(false);
    expect(issues).toEqual([
      { code: "empty", field: "strength", detail: "빈 칸" },
    ]);
  });

  it("한도를 넘으면 too_long", () => {
    const { ok, issues } = validateFeedback("가".repeat(41), {
      field: "strength",
    });
    expect(ok).toBe(false);
    expect(issues[0]?.code).toBe("too_long");
  });

  it("금지 표현이 있으면 banned_phrase", () => {
    const { ok, issues } = validateFeedback("반 평균보다 잘했습니다", {
      field: "comment",
    });
    expect(ok).toBe(false);
    expect(issues).toEqual([
      { code: "banned_phrase", field: "comment", detail: "반 평균" },
    ]);
  });

  it("{호칭} 말고 다른 중괄호는 bad_placeholder", () => {
    const { ok, issues } = validateFeedback("{이름}는 잘했습니다", {
      field: "comment",
    });
    expect(ok).toBe(false);
    expect(issues).toEqual([
      { code: "bad_placeholder", field: "comment", detail: "{이름}" },
    ]);
  });

  it("{호칭}은 허용한다", () => {
    const { ok, issues } = validateFeedback("{호칭}는 잘했습니다", {
      field: "comment",
    });
    expect(ok).toBe(true);
    expect(issues).toEqual([]);
  });

  it("문제 없으면 ok", () => {
    const { ok, issues } = validateFeedback("책을 열심히 읽었습니다", {
      field: "strength",
    });
    expect(ok).toBe(true);
    expect(issues).toEqual([]);
  });
});

describe("validateFeedbackDraft", () => {
  it("세 칸을 모두 검사해 합친다", () => {
    const { ok, issues } = validateFeedbackDraft({
      strength: "책을 열심히 읽었습니다",
      improve: "",
      comment: "반드시 좋아집니다",
    });
    expect(ok).toBe(false);
    expect(issues).toHaveLength(2);
    expect(issues.map((i) => i.field)).toEqual(["improve", "comment"]);
  });

  it("세 칸 모두 문제 없으면 ok", () => {
    const { ok } = validateFeedbackDraft({
      strength: "책을 열심히 읽었습니다",
      improve: "다음 주에는 발표를 더 해 봅시다",
      comment: "오늘도 성실하게 수업에 참여했습니다",
    });
    expect(ok).toBe(true);
  });
});
