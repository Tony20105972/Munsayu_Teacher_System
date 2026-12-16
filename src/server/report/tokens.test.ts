import { describe, expect, it } from "vitest";
import { config } from "@/server/config";
import { createToken, hashToken } from "./tokens";

describe("report: createToken", () => {
  it("config.share.tokenBytes 길이의 base64url 문자열을 만든다", () => {
    const token = createToken();
    expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
    // base64url: tokenBytes 바이트를 4/3배로 인코딩 (패딩 없음)
    expect(token.length).toBe(Math.ceil((config.share.tokenBytes * 4) / 3));
  });

  it("매번 다른 토큰을 만든다", () => {
    expect(createToken()).not.toBe(createToken());
  });
});

describe("report: hashToken", () => {
  it("같은 토큰, 같은 pepper면 항상 같은 해시 (결정적)", () => {
    process.env.TOKEN_PEPPER = "test-pepper-1";
    const token = createToken();
    expect(hashToken(token)).toBe(hashToken(token));
  });

  it("64자 16진수 해시(HMAC-SHA256)를 돌려준다", () => {
    process.env.TOKEN_PEPPER = "test-pepper-1";
    expect(hashToken(createToken())).toMatch(/^[0-9a-f]{64}$/);
  });

  it("pepper가 다르면 같은 토큰도 다른 해시가 된다", () => {
    const token = createToken();
    process.env.TOKEN_PEPPER = "pepper-a";
    const hashA = hashToken(token);
    process.env.TOKEN_PEPPER = "pepper-b";
    const hashB = hashToken(token);
    expect(hashA).not.toBe(hashB);
  });
});
