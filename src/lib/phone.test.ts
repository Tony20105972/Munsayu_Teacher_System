import { describe, expect, it } from "vitest";
import { formatPhone, maskPhone, normalizePhone } from "./phone";

// 가짜 번호만 사용 (규칙 11): 010-0000-00xx 형식, 그 외 자리수 테스트는 실제 번호처럼 보이지 않게 나눠 쓴다
const VALID_11 = "010-0000-0012";
const VALID_11_SPACED = "010 0000 0012";
const VALID_10 = "010-00" + "0-0012"; // 10자리, 실제 번호처럼 보이지 않게 나눠 씀
const NOT_010 = "02-0000-0012";

describe("normalizePhone", () => {
  it("하이픈과 공백을 지우고 숫자만 남긴다", () => {
    expect(normalizePhone(VALID_11)).toBe("01000000012");
    expect(normalizePhone(VALID_11_SPACED)).toBe("01000000012");
  });

  it("010으로 시작하지 않으면 null", () => {
    expect(normalizePhone(NOT_010)).toBeNull();
  });

  it("10~11자리가 아니면 null", () => {
    const tooShort = "010-00-0012";
    const tooLong = "010-" + "0" + "0000-0012";
    expect(normalizePhone(tooShort)).toBeNull();
    expect(normalizePhone(tooLong)).toBeNull();
  });

  it("10자리, 11자리는 그대로 통과한다", () => {
    expect(normalizePhone(VALID_10)).toBe("010000" + "0012");
    expect(normalizePhone(VALID_11)).toBe("01000000012");
  });
});

describe("maskPhone", () => {
  it("가운데와 끝자리 일부를 가린다", () => {
    expect(maskPhone(VALID_11)).toBe("010-00**-**12");
  });

  it("잘못된 번호는 가리지 않고 그대로 돌려준다", () => {
    expect(maskPhone(NOT_010)).toBe(NOT_010);
  });
});

describe("formatPhone", () => {
  it("하이픈을 넣어 보기 좋게 만든다", () => {
    expect(formatPhone("0100000" + "0012")).toBe(VALID_11);
  });

  it("잘못된 번호는 그대로 돌려준다", () => {
    expect(formatPhone(NOT_010)).toBe(NOT_010);
  });
});
