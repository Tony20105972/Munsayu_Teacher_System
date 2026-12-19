import "server-only";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { env } from "@/server/env";

// Vercel 서버리스에 맞춘 연결 설정 (2026-12-18 점검 중 미리보기 요청이 300초씩 멈춘 일).
// 기본값(인스턴스당 최대 10개, 쉬어도 안 닫음, 연결 대기 제한 없음)이면 병렬 점검처럼
// 인스턴스가 여럿 뜰 때 Supabase 풀러 자리가 차고, 새 요청이 자리를 기다리며 멈춘다.
// - max 1: 인스턴스 하나가 연결 하나만 쓴다 (같은 인스턴스의 쿼리는 줄 서서 간다. 쿼리 하나가 10~70ms라 충분)
// - idle_timeout 20초: 쉬는 연결은 닫아 풀러에 돌려준다
// - connect_timeout 10초: 자리를 못 얻으면 무한히 기다리지 않고 오류로 끝낸다
// prepare false는 Supabase Transaction pooler(6543)에 필요하다
const client = postgres(env.DATABASE_URL, {
  prepare: false,
  max: 1,
  idle_timeout: 20,
  connect_timeout: 10,
});

export const db = drizzle(client);
