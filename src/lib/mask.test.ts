import { describe, expect, it } from "vitest";
import { maskExample } from "./mask";

describe("maskExample", () => {
  it("빈 문자열은 그대로 빈 문자열이다", () => {
    expect(maskExample("")).toBe("");
  });

  it("두 글자 이하는 성씨 등 일부도 보이지 않게 전부 가린다", () => {
    expect(maskExample("김")).toBe("*");
    expect(maskExample("김철")).toBe("**");
  });

  it("세 글자 이상은 처음과 끝만 보이게 가운데를 가린다", () => {
    expect(maskExample("김철수")).toBe("김*수");
    expect(maskExample("010-0000-0011")).toBe("0***********1");
  });
});
