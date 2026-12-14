import { describe, expect, it } from "vitest";
import { lmsBytes } from "./bytes";

describe("lmsBytes", () => {
  it("한글은 2바이트, ASCII는 1바이트로 센다", () => {
    expect(lmsBytes("가a")).toBe(3);
  });

  it("줄바꿈은 1바이트로 센다", () => {
    expect(lmsBytes("\n")).toBe(1);
  });
});
