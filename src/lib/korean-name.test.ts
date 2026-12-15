import { describe, expect, it } from "vitest";
import { splitGivenName } from "./korean-name";

describe("splitGivenName", () => {
  it("한 글자 성은 나머지를 호칭용 이름으로 쓴다", () => {
    expect(splitGivenName("김민준")).toBe("민준");
  });

  it("두 글자 성(남궁, 황보 등)은 두 글자를 성으로 뗀다", () => {
    expect(splitGivenName("남궁민")).toBe("민");
  });

  it("두 글자 이름도 같은 규칙을 따른다", () => {
    expect(splitGivenName("이솔")).toBe("솔");
  });

  it("외자 이름은 뗄 것이 없어 이름 전체를 쓴다", () => {
    expect(splitGivenName("강")).toBe("강");
  });
});
