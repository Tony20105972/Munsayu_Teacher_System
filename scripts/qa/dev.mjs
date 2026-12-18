#!/usr/bin/env node
// pnpm qa:dev — 맥에서 미리보기와 같은 점검 DB로 개발 서버를 띄운다 (http://localhost:3100).
// 서버 오류는 이 터미널에 원문으로 나온다. 임시 로그를 커밋해 미리보기로 실험하지 않고 여기서 재현한다.
// 다른 터미널에서 pnpm qa:local -- -g "QA-A04"로 같은 테스트를 이 서버에 돌린다 (결과는 점검 목록에 기록되지 않음).
// 운영과 같은 DB다: 점검 지점 데이터만 바꾼다. 값은 .env.qa.local에서 읽고 출력하지 않는다.
import { spawn } from "node:child_process";
import { assertQaSafe, qaEnv } from "./env.mjs";

assertQaSafe();
const anonKey = process.env.QA_SUPABASE_ANON_KEY;
if (!anonKey) {
  console.error(
    ".env.qa.local에 QA_SUPABASE_ANON_KEY가 없습니다 (Supabase → Project Settings → API Keys의 anon 키). 사람이 넣어야 합니다.",
  );
  process.exit(1);
}

const env = {
  ...process.env,
  DATABASE_URL: qaEnv.databaseUrl,
  NEXT_PUBLIC_SUPABASE_URL: qaEnv.supabaseUrl,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: anonKey,
  SUPABASE_SERVICE_ROLE_KEY: qaEnv.serviceRoleKey,
  MEDIA_BUCKET: process.env.QA_MEDIA_BUCKET || "cosmo-media-private",
  APP_URL: "http://localhost:3100",
  REPORT_BASE_URL: "http://localhost:3100/r/",
  // 미리보기와 다른 값이면 미리보기에서 만든 학부모 링크는 여기서 열리지 않는다 (여기서 만든 링크만 열림)
  TOKEN_PEPPER: process.env.QA_TOKEN_PEPPER || "qa-local-dev-only",
};

console.log("점검 DB로 개발 서버 시작: http://localhost:3100");
const child = spawn("pnpm", ["exec", "next", "dev", "-p", "3100"], {
  env,
  stdio: "inherit",
});
child.on("exit", (code) => process.exit(code ?? 0));
