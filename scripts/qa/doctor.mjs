#!/usr/bin/env node
// pnpm qa:doctor — 점검 세션을 시작하기 전에 환경을 한 번에 진단한다 (30초 안).
// 환경 문제로 세션을 태우거나 막힘(blocked)으로 끝나지 않게, 문제를 '사람이 할 일'과 '에이전트가 할 일'로 나눠 알려 준다.
// 종료 코드: 0 정상, 1 사람이 할 일이 있음(에이전트는 멈추고 알림), 2 에이전트가 고칠 수 있음(예: pnpm qa:seed)
// 결과는 test-results/qa-doctor.json에도 남긴다 (qa.mjs brief, /resume이 읽음). 비밀값은 출력하지 않는다.
import { execSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { qaEnv, assertQaSafe, qaBypassHeaders, isLocalQa } from "./env.mjs";
import { sameApp } from "../agent/lib.mjs";

const results = []; // { ok, who: '사람'|'에이전트'|'', msg }
const ok = (msg) => results.push({ ok: true, who: "", msg });
const bad = (who, msg) => results.push({ ok: false, who, msg });
const warn = (msg) => results.push({ ok: true, who: "", msg: `주의: ${msg}` });

async function main() {
  // 1. 비밀값 이름 (값은 보지 않는다)
  const required = {
    QA_BASE_URL: qaEnv.baseUrl,
    QA_DATABASE_URL: qaEnv.databaseUrl,
    QA_SUPABASE_URL: qaEnv.supabaseUrl,
    QA_SUPABASE_SERVICE_ROLE_KEY: qaEnv.serviceRoleKey,
    QA_PROJECT_REF: qaEnv.projectRef,
  };
  const missing = Object.entries(required)
    .filter(([, v]) => !v)
    .map(([k]) => k);
  if (missing.length) {
    bad("사람", `.env.qa.local에 ${missing.join(", ")} 없음`);
    return;
  }
  if (!process.env.QA_SUPABASE_ANON_KEY)
    warn(
      "QA_SUPABASE_ANON_KEY 없음: pnpm qa:dev(맥 재현)를 못 씀. 사람이 .env.qa.local에 넣을 것",
    );

  // 2. 운영 차단 안전장치
  try {
    assertQaSafe();
    ok("안전장치 통과 (점검 DB, 미리보기 주소)");
  } catch (e) {
    bad("사람", e.message);
    return;
  }

  // 3. 미리보기 응답과 배포 버전
  try {
    const res = await fetch(new URL("/api/version", qaEnv.baseUrl), {
      headers: qaBypassHeaders(),
      signal: AbortSignal.timeout(10_000),
    });
    if (res.status === 401 || res.status === 403)
      bad(
        "사람",
        `미리보기가 ${res.status}: Vercel 미리보기 보호가 켜졌으면 우회 비밀값(VERCEL_AUTOMATION_BYPASS_SECRET)을 .env.qa.local에`,
      );
    else if (res.status === 404)
      bad(
        "사람",
        "미리보기 /api/version이 404: QA_BASE_URL이 phase-5.5/qa 브랜치 도메인에 붙어 있는지 Vercel Domains에서 확인",
      );
    else if (!res.ok)
      bad("사람", `미리보기 응답 ${res.status}: Vercel 배포 상태 확인`);
    else {
      const { sha } = await res.json();
      const head = execSync("git rev-parse HEAD").toString().trim();
      if (sameApp(sha, head))
        ok(`미리보기가 지금 앱 코드와 같음 (${String(sha).slice(0, 7)})`);
      else
        warn(
          `미리보기(${String(sha).slice(0, 7)})가 지금 앱 코드(${head.slice(0, 7)})보다 뒤: 푸시 전이면 정상, 푸시했는데 10분 넘게 그대로면 Vercel 빌드 실패 확인`,
        );
    }
  } catch (e) {
    if (isLocalQa)
      bad("에이전트", "맥 개발 서버가 꺼져 있음: 다른 터미널에서 pnpm qa:dev");
    else
      bad(
        "사람",
        `미리보기에 닿지 않음 (${e.name === "TimeoutError" ? "10초 초과" : e.message}): QA_BASE_URL, 네트워크, Vercel 상태 확인`,
      );
  }

  // 4. 점검 DB와 점검 데이터
  let sql;
  try {
    const { default: postgres } = await import("postgres");
    sql = postgres(qaEnv.databaseUrl, {
      prepare: false,
      connect_timeout: 10,
      max: 1,
    });
    const [b] =
      await sql`select id from app.branches where name = '점검 지점' limit 1`;
    if (!b) bad("에이전트", "점검 데이터 없음: pnpm qa:seed");
    else {
      const [{ n }] =
        await sql`select count(*)::int as n from app.students where branch_id = ${b.id}`;
      if (n === 0) bad("에이전트", "점검 지점에 학생 없음: pnpm qa:seed");
      else ok(`점검 데이터 있음 (점검 지점 학생 ${n}명)`);
      const [{ m }] =
        await sql`select count(*)::int as m from app.students where branch_id <> ${b.id}`;
      if (m > 0)
        warn(
          `점검 지점 밖 학생 ${m}명: 사람이 넣은 가짜 테스트 데이터인지 확인. 실제 학생이면 점검을 멈춘다`,
        );
    }
  } catch (e) {
    const msg = String(e.message || e);
    if (/password|authentication/i.test(msg))
      bad("사람", "점검 DB 로그인 실패: QA_DATABASE_URL의 비밀번호 확인");
    else if (/does not exist/i.test(msg))
      bad(
        "에이전트",
        "점검 DB에 테이블 없음: 마이그레이션 적용 필요 (사람에게 확인 후 db:migrate)",
      );
    else bad("사람", `점검 DB에 닿지 않음: ${msg.slice(0, 80)}`);
  } finally {
    await sql?.end({ timeout: 2 });
  }

  // 5. 점검 계정 (서비스 키로 로그인 링크를 만들 수 있는가)
  try {
    const { createClient } = await import("@supabase/supabase-js");
    const admin = createClient(qaEnv.supabaseUrl, qaEnv.serviceRoleKey, {
      auth: { persistSession: false },
    }).auth.admin;
    const { data, error } = await admin.listUsers({ perPage: 1000 });
    if (error)
      bad(
        "사람",
        `Supabase 관리자 키로 접근 실패: QA_SUPABASE_SERVICE_ROLE_KEY 확인 (${error.message.slice(0, 60)})`,
      );
    else {
      const qa = data.users.filter((u) =>
        u.email?.endsWith("@cosmo.test"),
      ).length;
      if (qa < 5) bad("에이전트", `점검 계정 ${qa}/5개: pnpm qa:seed`);
      else ok(`점검 계정 ${qa}개`);
    }
  } catch (e) {
    bad("사람", `Supabase에 닿지 않음: ${String(e.message).slice(0, 80)}`);
  }
}

await main();
const human = results.filter((r) => !r.ok && r.who === "사람");
const agent = results.filter((r) => !r.ok && r.who === "에이전트");
for (const r of results)
  console.log(
    `${r.ok ? (r.msg.startsWith("주의") ? "△" : "✓") : "✗"} ${r.who ? `[${r.who}] ` : ""}${r.msg}`,
  );
const code = human.length ? 1 : agent.length ? 2 : 0;
console.log(
  code === 0
    ? "진단: 정상"
    : code === 1
      ? "진단: 사람이 할 일이 있음. 위 [사람] 줄을 사용자에게 알리고 멈춘다"
      : "진단: 에이전트가 고칠 수 있음. 위 [에이전트] 줄을 처리하고 다시 진단",
);
mkdirSync("test-results", { recursive: true });
writeFileSync(
  "test-results/qa-doctor.json",
  JSON.stringify({ code, at: new Date().toISOString(), results }),
);
process.exit(code);
