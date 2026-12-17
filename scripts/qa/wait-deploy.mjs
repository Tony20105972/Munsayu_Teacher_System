#!/usr/bin/env node
// node scripts/qa/wait-deploy.mjs — QA_BASE_URL/api/version의 sha가 지금 커밋(HEAD)과 같아질 때까지
// 15초 간격으로 최대 10분 기다린다. 점검 항목을 고친 뒤 재확인 전에 항상 돌린다.
import { execSync } from "node:child_process";
import { assertQaSafe, qaBypassHeaders, qaEnv } from "./env.mjs";

const INTERVAL_MS = 15_000;
const TIMEOUT_MS = 10 * 60 * 1000;

async function checkOnce() {
  const res = await fetch(new URL("/api/version", qaEnv.baseUrl), {
    headers: qaBypassHeaders(),
    cache: "no-store",
  });
  if (!res.ok) return { ok: false, detail: `응답 ${res.status}` };
  const body = await res.json();
  return { ok: true, sha: body.sha };
}

async function main() {
  assertQaSafe();
  const target = execSync("git rev-parse HEAD").toString().trim();
  const deadline = Date.now() + TIMEOUT_MS;

  while (Date.now() < deadline) {
    try {
      const result = await checkOnce();
      if (result.ok && result.sha === target) {
        console.log(`ok: 배포 반영됨 (${result.sha.slice(0, 7)})`);
        return;
      }
      console.log(
        result.ok
          ? `대기: 배포 sha ${result.sha.slice(0, 7)} ≠ 현재 ${target.slice(0, 7)}`
          : `대기: ${result.detail}`,
      );
    } catch (err) {
      console.log(`대기: 요청 실패 (${err.message})`);
    }
    await new Promise((resolve) => setTimeout(resolve, INTERVAL_MS));
  }

  console.error(
    `실패: ${TIMEOUT_MS / 60_000}분 안에 배포(${target.slice(0, 7)})가 반영되지 않았습니다.`,
  );
  process.exitCode = 1;
}

main();
