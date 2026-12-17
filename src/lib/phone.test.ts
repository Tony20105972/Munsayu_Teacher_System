import { describe, expect, it } from "vitest";
import {
  extractMobile,
  formatPhone,
  looksMaskedPhone,
  maskPhone,
} from "./phone";

// 가짜 번호만 사용 (규칙 11): 010-0000-00xx 형식, 그 외 자리수 테스트는 실제 번호처럼 보이지 않게 나눠 쓴다
const VALID_11 = "010-0000-0012";
const VALID_11_SPACED = "010 0000 0012";
const NOT_010 = "02-0000-0012";

describe("extractMobile", () => {
  it("하이픈과 공백을 지우고 010 11자리를 돌려준다", () => {
    expect(extractMobile(VALID_11)).toBe("01000000012");
    expect(extractMobile(VALID_11_SPACED)).toBe("01000000012");
  });

  it("010으로 시작하지 않으면 null", () => {
    expect(extractMobile(NOT_010)).toBeNull();
  });

  it("옛 10자리 010 번호는 더 이상 인정하지 않는다", () => {
    const old10 = "010-00" + "0-0012"; // 10자리, 실제 번호처럼 보이지 않게 나눠 씀
    expect(extractMobile(old10)).toBeNull();
  });

  it("숫자로 저장돼 앞의 0이 빠진 값(10자리, 10으로 시작)은 앞에 0을 붙인다", () => {
    expect(extractMobile("10000000" + "12")).toBe("01000000012");
  });

  it("점으로 구분해도 읽는다", () => {
    expect(extractMobile("010.0000.0012")).toBe("01000000012");
  });

  it("+82, 82로 시작하면 0으로 바꾼다", () => {
    expect(extractMobile("+82 10-0000-0012")).toBe("01000000012");
    expect(extractMobile("82-10-0000-0012")).toBe("01000000012");
  });

  it("한 칸에 번호가 여러 개면 첫 번째 010 번호를 쓴다(쉼표·슬래시·줄바꿈 구분)", () => {
    expect(extractMobile("010-0000-0012 / 010-0000-0099")).toBe("01000000012");
    expect(extractMobile("010-0000-0012, 010-0000-0099")).toBe("01000000012");
    expect(extractMobile("010-0000-0012\n010-0000-0099")).toBe("01000000012");
  });

  it("구분자 없이 공백만으로 번호가 여럿이어도 첫 번째를 쓴다", () => {
    expect(extractMobile("010-0000-0091 010-0000-0092")).toBe("01000000091");
  });

  it("번호 뒤에 (모)/(부) 같은 이름표가 붙어도 번호만 집어낸다", () => {
    expect(extractMobile("010-0000-0091(모) 010-0000-0092(부)")).toBe(
      "01000000091",
    );
  });

  it("'모:번호;부:번호'처럼 이름표와 번호가 섞여도 첫 번째 010 번호를 찾는다", () => {
    expect(extractMobile("모:01000000091;부:01000000092")).toBe("01000000091");
  });

  it("빈 문자열이나 번호가 없으면 null", () => {
    expect(extractMobile("")).toBeNull();
    expect(extractMobile("메모 없음")).toBeNull();
  });
});

describe("looksMaskedPhone", () => {
  it("숫자 자리에 *, ●, x가 섞인 전화번호 모양이면 true", () => {
    expect(looksMaskedPhone("010-****-0091")).toBe(true);
    expect(looksMaskedPhone("010-●●●●-0091")).toBe(true);
    expect(looksMaskedPhone("010-xxxx-0091")).toBe(true);
  });

  it("가려지지 않은 번호나 전화번호 모양이 아니면 false", () => {
    expect(looksMaskedPhone("010-0000-0091")).toBe(false);
    expect(looksMaskedPhone("메모 없음")).toBe(false);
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
