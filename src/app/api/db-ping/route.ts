import { NextResponse } from "next/server";
import { pingDb } from "@/server/perf/db-ping";

// DB 연결 진단 (ADR 0015). 운영에서는 열지 않는다. 진단 함수는 src/server/perf/db-ping.ts
export const maxDuration = 30;
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (process.env.VERCEL_ENV === "production") {
    return new NextResponse(null, { status: 404 });
  }
  const n = Math.min(
    Math.max(Number(new URL(request.url).searchParams.get("n")) || 8, 1),
    20,
  );
  return NextResponse.json(await pingDb(n));
}
