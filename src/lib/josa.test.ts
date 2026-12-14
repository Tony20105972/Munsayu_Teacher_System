import { describe, expect, it } from "vitest";
import { callName, hasBatchim, withJosa } from "./josa";

describe("hasBatchim", () => {
  it("받침이 있으면 true", () => {
    expect(hasBatchim("민준")).toBe(true);
    expect(hasBatchim("하늘")).toBe(true);
  });

  it("받침이 없으면 false", () => {
    expect(hasBatchim("서아")).toBe(false);
  });

  it("한글이 아니면 false", () => {
    expect(hasBatchim("Tom")).toBe(false);
  });
});

describe("callName", () => {
  it("받침이 있으면 이를 붙인다", () => {
    expect(callName("민준")).toBe("민준이");
    expect(callName("하늘")).toBe("하늘이");
  });

  it("받침이 없으면 그대로", () => {
    expect(callName("서아")).toBe("서아");
  });

  it("영문 이름은 그대로", () => {
    expect(callName("Tom")).toBe("Tom");
  });
});

describe("withJosa", () => {
  it("민준(받침)은 호칭에 이를 붙이고 는을 쓴다", () => {
    expect(withJosa(callName("민준"), "는")).toBe("민준이는");
  });

  it("서아(받침 없음)는 그대로 는을 쓴다", () => {
    expect(withJosa(callName("서아"), "는")).toBe("서아는");
  });

  it("하늘(ㄹ받침)은 호칭에 이를 붙이고 는을 쓴다", () => {
    expect(withJosa(callName("하늘"), "는")).toBe("하늘이는");
  });

  it("조사 4쌍을 받침 유무에 따라 고른다", () => {
    expect(withJosa("민준", "은")).toBe("민준은");
    expect(withJosa("서아", "은")).toBe("서아는");
    expect(withJosa("민준", "이")).toBe("민준이");
    expect(withJosa("서아", "이")).toBe("서아가");
    expect(withJosa("민준", "을")).toBe("민준을");
    expect(withJosa("서아", "을")).toBe("서아를");
    expect(withJosa("민준", "와")).toBe("민준과");
    expect(withJosa("서아", "와")).toBe("서아와");
  });

  it("영문 이름이면 괄호 표기를 쓴다", () => {
    expect(withJosa("Tom", "은")).toBe("Tom(은)는");
  });
});
