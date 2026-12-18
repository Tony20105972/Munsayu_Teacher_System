#!/usr/bin/env node
// node scripts/qa/wait-deploy.mjs — QA_BASE_URL/api/version의 sha가 지금 커밋(HEAD)과 같아질 때까지
// 5초 간격으로 최대 10분 기다린다. 미리보기에서 점검하기 전에 항상 돌린다.
// 배포 sha가 지금 커밋과 같거나, 둘 사이에 앱 코드(APP_PATHS) 변경이 없으면 반영된 것으로 본다
// (기록, 테스트, 문서만 바뀐 커밋은 Vercel이 다시 빌드하지 않는다: vercel.json ignoreCommand).
// 반영되면 test-results/qa-deployed.json에 남긴다. qa.mjs sync는 이 기록과 지금 커밋이 앱 코드로 같을 때만 결과를 받는다.
// 출력은 상태가 바뀔 때만 한 줄 (기다리는 동안 컨텍스트를 채우지 않게).
import { execSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { assertQaSafe, qaBypassHeaders, qaEnv } from "./env.mjs";
import { sameApp } from "../agent/lib.mjs";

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
      if (result.ok && sameApp(result.sha, target)) {
        mkdirSync("test-results", { recursive: true });
        writeFileSync(
          "test-results/qa-deployed.json",
          JSON.stringify({
            sha: target,
            deployedSha: result.sha,
            at: new Date().toISOString(),
          }),
        );
        console.log(
          result.sha === target
            ? `ok: 배포 반영됨 (${target.slice(0, 7)})`
            : `ok: 배포 ${result.sha.slice(0, 7)}와 지금 커밋 ${target.slice(0, 7)} 사이에 앱 코드 변경 없음`,
        );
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
