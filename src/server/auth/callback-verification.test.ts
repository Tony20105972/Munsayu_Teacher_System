import { describe, expect, it } from "vitest";
import { pickVerification } from "./callback-verification";

describe("pickVerification", () => {
  it("code가 있으면 code 경로를 고른다", () => {
    expect(pickVerification({ code: "abc" })).toEqual({
      kind: "code",
      code: "abc",
    });
  });

  it("code가 없고 token_hash + type이 있으면 otp 경로를 고른다", () => {
    expect(
      pickVerification({ tokenHash: "hashed-token", type: "magiclink" }),
    ).toEqual({ kind: "otp", type: "magiclink", tokenHash: "hashed-token" });
  });

  it("code와 token_hash가 둘 다 있으면 code를 우선한다", () => {
    expect(
      pickVerification({
        code: "abc",
        tokenHash: "hashed-token",
        type: "magiclink",
      }),
    ).toEqual({ kind: "code", code: "abc" });
  });

  it("token_hash만 있고 type이 없으면 아무 것도 고르지 않는다", () => {
    expect(pickVerification({ tokenHash: "hashed-token" })).toBeNull();
  });

  it("아무 것도 없으면 null", () => {
    expect(pickVerification({})).toBeNull();
  });
});
