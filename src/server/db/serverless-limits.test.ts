import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// 2026-12-18: 미리보기 요청이 DB 연결을 기다리며 300초씩 멈췄다. 연결 설정과 실행 시간 제한이 빠지지 않게 한다
const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = path.join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });

describe("서버리스 한도", () => {
  it("DB 연결은 쉬면 닫고, 연결 대기에 제한이 있고, 인스턴스당 1개로 줄이지 않는다", () => {
    const src = readFileSync("src/server/db/client.ts", "utf8");
    // max 1이면 잠금을 기다리는 쿼리 하나가 같은 인스턴스의 모든 요청을 멈춘다 (2026-12-19)
    expect(src).not.toMatch(/max:\s*1\b/);
    // 연결이 모두 바쁠 때 쿼리를 겹쳐 보내면 Supavisor에서 응답을 못 받아 멈춘다 (ADR 0015)
    expect(src).toMatch(/max_pipeline:\s*1\b/);
    expect(src).toMatch(/idle_timeout:\s*\d+/);
    expect(src).toMatch(/connect_timeout:\s*\d+/);
  });

  it("루트 레이아웃과 모든 라우트 핸들러가 maxDuration을 30초 이하로 둔다", () => {
    const files = [
      "src/app/layout.tsx",
      ...walk("src/app").filter((f) => /[\\/]route\.ts$/.test(f)),
    ];
    const bad = files.filter((f) => {
      const m = readFileSync(f, "utf8").match(
        /export const maxDuration = (\d+);/,
      );
      return !m || Number(m[1]) > 30;
    });
    expect(bad).toEqual([]);
  });
});
