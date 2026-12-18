#!/usr/bin/env node
// node scripts/qa/wait-deploy.mjs — QA_BASE_URL/api/version의 sha가 지금 커밋(HEAD)과 같아질 때까지
// 5초 간격으로 최대 10분 기다린다. 미리보기에서 점검하기 전에 항상 돌린다.
// 반영되면 test-results/qa-deployed.json에 sha를 남긴다. qa.mjs sync는 이 기록과 지금 커밋이 같을 때만 결과를 받는다.
// 출력은 상태가 바뀔 때만 한 줄 (기다리는 동안 컨텍스트를 채우지 않게).
import { execSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { assertQaSafe, qaBypassHeaders, qaEnv } from "./env.mjs";

const INTERVAL_MS = 5_000;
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
  let last = "";

  while (Date.now() < deadline) {
    try {
      const result = await checkOnce();
      if (result.ok && result.sha === target) {
        mkdirSync("test-results", { recursive: true });
        writeFileSync(
          "test-results/qa-deployed.json",
          JSON.stringify({ sha: target, at: new Date().toISOString() }),
        );
        console.log(`ok: 배포 반영됨 (${result.sha.slice(0, 7)})`);
        return;
      }
      const msg = result.ok
        ? `대기: 배포 sha ${result.sha.slice(0, 7)} ≠ 현재 ${target.slice(0, 7)}`
        : `대기: ${result.detail}`;
      if (msg !== last) console.log(msg);
      last = msg;
    } catch (err) {
      const msg = `대기: 요청 실패 (${err.message})`;
      if (msg !== last) console.log(msg);
      last = msg;
    }
    await new Promise((resolve) => setTimeout(resolve, INTERVAL_MS));
  }

  console.error(
    `실패: ${TIMEOUT_MS / 60_000}분 안에 배포(${target.slice(0, 7)})가 반영되지 않았습니다.`,
  );
  process.exitCode = 1;
}

main();
