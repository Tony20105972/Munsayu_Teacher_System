import { describe, expect, it } from "vitest";
import { effectiveText } from "./effective";

describe("effectiveText", () => {
  it("final_* 세 칸을 그대로 돌려준다", () => {
    expect(
      effectiveText({
        finalStrength: "책을 열심히 읽었습니다",
        finalImprove: "발표를 더 해 봅시다",
        finalComment: "성실하게 참여했습니다",
      }),
    ).toEqual({
      strength: "책을 열심히 읽었습니다",
      improve: "발표를 더 해 봅시다",
      comment: "성실하게 참여했습니다",
    });
  });
});
