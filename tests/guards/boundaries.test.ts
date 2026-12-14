// docs/architecture.md 의존 방향
import { describe, expect, it } from "vitest";
import { isTest, read, walk } from "./_scan";

const imports = (f: string) =>
  [...read(f).matchAll(/(?:from\s+|import\s*\()\s*['"]([^'"]+)['"]/g)].map(
    (m) => m[1] ?? "",
  );

describe("의존 방향", () => {
  it("components는 server를 가져오지 않는다", () => {
    const bad = walk("src/components").filter((f) =>
      imports(f).some((i) => /(^@\/server|\/server\/)/.test(i)),
    );
    expect(bad).toEqual([]);
  });
  it("app은 server/db, server/llm을 직접 가져오지 않는다", () => {
    const bad = walk("src/app").filter((f) =>
      imports(f).some((i) => /^@\/server\/(db|llm)\b/.test(i)),
    );
    expect(bad).toEqual([]);
  });
  it("lib는 server와 Node 전용 모듈을 가져오지 않는다", () => {
    const bad = walk("src/lib").filter((f) =>
      imports(f).some((i) => /^@\/server|^node:|^fs$|^path$/.test(i)),
    );
    expect(bad).toEqual([]);
  });
  it("Anthropic SDK는 src/server/llm에서만 가져온다", () => {
    const bad = walk("src").filter(
      (f) =>
        !f.startsWith("src/server/llm/") &&
        !isTest(f) &&
        imports(f).some((i) => i.startsWith("@anthropic-ai/sdk")),
    );
    expect(bad).toEqual([]);
  });
  it("server 모듈은 app, components를 가져오지 않는다", () => {
    const bad = walk("src/server").filter((f) =>
      imports(f).some((i) => /^@\/(app|components)\b/.test(i)),
    );
    expect(bad).toEqual([]);
  });
});
