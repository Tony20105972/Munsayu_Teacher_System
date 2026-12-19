import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";

// 요청 단계별 시간 측정. 개인정보(학생 이름, 전화번호, 메모 등)는 담지 않는다.
// phase 이름과 ms, count 같은 숫자만 console.log(JSON)으로 남긴다.

type Span = {
  phase: string;
  ms: number;
  extra?: Record<string, number | string>;
};

type Ctx = {
  reqId: string;
  spans: Span[];
  // 시작했지만 아직 안 끝난 단계 (멈춘 요청에서 어디서 멈췄는지 보려고)
  inflight: Set<string>;
};

// 이 시간이 지나도 안 끝난 요청은 진행 중인 단계를 한 번 찍는다 (2026-12-19 DB 요청 멈춤 조사)
const SLOW_REQUEST_MS = 8000;

const als = new AsyncLocalStorage<Ctx>();

export function newRequestId(): string {
  return crypto.randomUUID().slice(0, 8);
}

// layout.tsx, page.tsx 각각의 최상단에서 한 번씩 부른다 (같은 요청이어도
// React가 layout과 page를 별도로 호출하므로 컨텍스트를 공유하지 않는다).
export async function runWithTiming<T>(
  reqId: string,
  scope: string,
  fn: () => Promise<T>,
): Promise<T> {
  const ctx: Ctx = { reqId, spans: [], inflight: new Set() };
  const startedAt = performance.now();
  const watchdog = setTimeout(() => {
    console.log(
      JSON.stringify({
        evt: "slow-request",
        reqId,
        scope,
        ms: Math.round(performance.now() - startedAt),
        inflight: [...ctx.inflight],
        done: ctx.spans.map((s) => s.phase),
      }),
    );
  }, SLOW_REQUEST_MS);
  watchdog.unref?.();
  return als.run(ctx, async () => {
    try {
      return await fn();
    } finally {
      clearTimeout(watchdog);
      const totalMs = Math.round(performance.now() - startedAt);
      const dbSpans = ctx.spans.filter((s) => s.phase.startsWith("db:"));
      const queryCount = dbSpans.length;
      const queryMs = dbSpans.reduce((sum, s) => sum + s.ms, 0);
      console.log(
        JSON.stringify({
          evt: "perf-summary",
          reqId,
          scope,
          totalMs,
          queryCount,
          queryMs,
          spans: ctx.spans,
        }),
      );
    }
  });
}

export async function time<T>(
  phase: string,
  fn: () => Promise<T>,
  extra?: Record<string, number | string>,
): Promise<T> {
  const store = als.getStore();
  const start = performance.now();
  store?.inflight.add(phase);
  try {
    return await fn();
  } finally {
    const ms = Math.round(performance.now() - start);
    store?.inflight.delete(phase);
    store?.spans.push({ phase, ms, extra });
  }
}
