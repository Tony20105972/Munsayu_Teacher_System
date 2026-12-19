import "server-only";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { env } from "@/server/env";

// Vercel 서버리스에 맞춘 연결 설정.
// - idle_timeout 20초: 쉬는 연결은 닫아 풀러에 돌려준다
// - connect_timeout 10초: 연결을 못 얻으면 무한히 기다리지 않고 오류로 끝낸다
// - max는 기본값(10)을 쓴다. 1로 줄였더니(2026-12-19) 쿼리 하나가 잠금을 기다릴 때
//   같은 인스턴스(Fluid compute가 여러 요청을 한 인스턴스에서 처리)의 모든 요청이 그 뒤에 줄 서서 멈췄다
// prepare false는 Supabase Transaction pooler(6543)에 필요하다
const client = postgres(env.DATABASE_URL, {
  prepare: false,
  idle_timeout: 20,
  connect_timeout: 10,
});

export const db = drizzle(client);
