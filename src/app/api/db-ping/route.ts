import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/server/db/client";

// DB 연결 진단 (2026-12-19 요청 멈춤 조사). 운영에서는 열지 않는다.
// select 1을 동시에 n개 보내 각각 걸린 시간과 연결(백엔드 pid)을 돌려준다. 데이터는 읽지 않는다
export const maxDuration = 30;
export const dynamic = "force-dynamic";

let lastCallAt = 0;

export async function GET(request: Request) {
  if (process.env.VERCEL_ENV === "production") {
    return new NextResponse(null, { status: 404 });
  }
  const n = Math.min(
    Math.max(Number(new URL(request.url).searchParams.get("n")) || 8, 1),
    20,
  );
  const now = Date.now();
  const idleMs = lastCallAt ? now - lastCallAt : null;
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
  return NextResponse.json({
    n,
    totalMs: Math.round(performance.now() - started),
    maxMs: Math.max(...results.map((r) => r.ms)),
    pids: [...new Set(results.map((r) => r.pid))].length,
    instanceIdleMs: idleMs,
  });
}
