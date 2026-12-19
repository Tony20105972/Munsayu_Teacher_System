import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/server/db/client";

// DB 연결 진단 (ADR 0015). select pg_backend_pid()를 동시에 n개 보내 걸린 시간과 쓴 연결 수를 잰다.
// 데이터는 읽지 않는다. 호출하는 라우트(/api/db-ping)는 운영에서 닫는다
let lastCallAt = 0;

export async function pingDb(n: number) {
  const now = Date.now();
  const instanceIdleMs = lastCallAt ? now - lastCallAt : null;
  lastCallAt = now;
  const started = performance.now();
  const results = await Promise.all(
    Array.from({ length: n }, async () => {
      const t0 = performance.now();
      const rows = await db.execute<{ pid: number }>(
        sql`select pg_backend_pid() as pid`,
      );
      return {
        ms: Math.round(performance.now() - t0),
        pid: Number([...rows][0]?.pid ?? 0),
      };
    }),
  );
  return {
    n,
    totalMs: Math.round(performance.now() - started),
    maxMs: Math.max(...results.map((r) => r.ms)),
    pids: new Set(results.map((r) => r.pid)).size,
    instanceIdleMs,
  };
}
