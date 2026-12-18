#!/usr/bin/env node
// pnpm qa:try "<단계>" [--preview] [--mobile]
//   예) pnpm qa:try "QA-S01 \[5/"      S01의 5단계만, 맥 개발 서버(localhost:3100)에서
//       pnpm qa:try "QA-S01" --preview  S01 전체를 미리보기에서 (닫기 전 확인용, 기록은 qa:e2e + sync)
// 5분 루프의 실험 한 번. 전체 로그는 test-results/qa-try.log에만 남기고 화면에는 결과만 짧게:
// 단계별 통과/실패, 실패한 단계 이름, 오류 한 줄, 코드 위치, 실패 순간의 화면 구조(최대 30줄), 캡처 경로.
// 맥 개발 서버가 꺼져 있으면 띄운다(로그 test-results/qa-dev.log). 결과는 점검 목록에 기록하지 않는다(sync는 qa:e2e 결과만).
// 같은 단계의 시도를 test-results/qa-tries.jsonl에 쌓아, 3번째 실패나 첫 실패 뒤 10분이면 보류하라고 알린다.
import { spawn, spawnSync, execFileSync } from "node:child_process";
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
} from "node:fs";
import path from "node:path";

const args = process.argv.slice(2).filter((a) => a !== "--");
const grep = args.find((a) => !a.startsWith("--"));
const preview = args.includes("--preview");
const project = args.includes("--mobile") ? "mobile" : "desktop";
if (!grep) {
  console.error('사용: pnpm qa:try "QA-S01 \\[5/" [--preview] [--mobile]');
  process.exit(1);
}
const LOCAL = "http://localhost:3100";
const MAX_TRIES = 3;
const MAX_MINUTES = 10;
mkdirSync("test-results", { recursive: true });

async function up(url) {
  try {
    const r = await fetch(new URL("/api/version", url), {
      signal: AbortSignal.timeout(5000),
    });
    return r.ok;
  } catch {
    return false;
  }
}

// 맥 개발 서버: 꺼져 있으면 백그라운드로 띄우고 준비될 때까지 기다린다 (최대 90초)
async function ensureDevServer() {
  if (await up(LOCAL)) return;
  const log = openSync("test-results/qa-dev.log", "a");
  const child = spawn("pnpm", ["qa:dev"], {
    detached: true,
    stdio: ["ignore", log, log],
  });
  let exited = null;
  child.on("exit", (code) => (exited = code));
  process.stdout.write("맥 개발 서버를 띄우는 중 (test-results/qa-dev.log)");
  for (let i = 0; i < 45; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    if (exited !== null) {
      const tail = readFileSync("test-results/qa-dev.log", "utf8")
        .trim()
        .split("\n")
        .slice(-5)
        .join("\n  ");
      console.error(`\n개발 서버가 바로 꺼졌습니다:\n  ${tail}`);
      process.exit(2);
    }
    if (await up(LOCAL)) {
      child.unref();
      console.log(" 준비됨");
      return;
    }
    process.stdout.write(".");
  }
  console.error(
    "\n90초 안에 준비되지 않았습니다. test-results/qa-dev.log 끝부분만 확인",
  );
  process.exit(2);
}

if (!preview) await ensureDevServer();

const report = "test-results/qa-try.json";
const env = {
  ...process.env,
  PLAYWRIGHT_JSON_OUTPUT_NAME: report,
  ...(preview ? {} : { QA_BASE_URL: LOCAL }),
};
const t0 = Date.now();
const logFd = openSync("test-results/qa-try.log", "w");
spawnSync(
  "pnpm",
  [
    "exec",
    "playwright",
    "test",
    "-c",
    "playwright.qa.config.ts",
    "-g",
    grep,
    `--project=${project}`,
    "--retries=0",
    "--reporter=json",
  ],
  { stdio: ["ignore", logFd, logFd], env },
);
const secs = Math.round((Date.now() - t0) / 1000);

if (!existsSync(report)) {
  console.error(
    "결과 파일이 없습니다. 설정 오류일 수 있습니다: test-results/qa-try.log 끝 20줄만 보세요",
  );
  process.exit(2);
}

const ANSI = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, "g");
const INTERACTIVE =
  /^\s*- (button|link|textbox|combobox|checkbox|radio|tab|heading|alert|status|dialog|cell|row|option)\b/;
const failedStep = (steps) => {
  for (const st of steps || []) {
    const inner = failedStep(st.steps);
    if (inner) return inner;
    if (st.error) return st.title;
  }
  return "";
};
const rows = [];
const walk = (suite) => {
  for (const spec of suite.specs || [])
    for (const t of spec.tests || []) {
      const r = (t.results || []).at(-1) || {};
      const e = r.error || r.errors?.[0] || {};
      rows.push({
        title: spec.title,
        status: t.status,
        ms: r.duration || 0,
        err: String(e.message || "")
          .replace(ANSI, "")
          .split("\n")
          .find((l) => l.trim()),
        // 기대한 것과 실제 값, 기다린 대상 (오류 문구 아래 몇 줄)
        detail: String(e.message || "")
          .replace(ANSI, "")
          .split("\n")
          .filter((l) =>
            /^\s*(Expected|Received|Locator|Timeout|- waiting for)/.test(l),
          )
          .slice(0, 4),
        loc: e.location
          ? `${path.relative(".", e.location.file)}:${e.location.line}`
          : "",
        step: failedStep(r.steps),
        skip: (t.annotations || []).find((a) => a.type === "skip")?.description,
        files: (r.attachments || []).filter((a) => a.path),
      });
    }
  for (const s of suite.suites || []) walk(s);
};
const json = JSON.parse(readFileSync(report, "utf8"));
for (const s of json.suites || []) walk(s);
for (const e of json.errors || [])
  rows.push({
    title: "(파일 오류)",
    status: "unexpected",
    err: String(e.message || "")
      .replace(ANSI, "")
      .split("\n")[0],
    loc: e.location
      ? `${path.relative(".", e.location.file)}:${e.location.line}`
      : "",
    files: [],
  });

const mark = {
  expected: "통과",
  flaky: "통과",
  unexpected: "실패",
  skipped: "건너뜀",
};
let printedFailure = false;
for (const r of rows) {
  console.log(
    `${mark[r.status] || r.status} ${r.title}${r.ms ? ` ${(r.ms / 1000).toFixed(1)}s` : ""}${r.status === "skipped" && r.skip ? ` (${r.skip})` : ""}`,
  );
  if (r.status !== "unexpected" || printedFailure) continue;
  printedFailure = true; // 자세한 것은 첫 실패만 (뒤 실패는 대개 앞 실패의 결과)
  if (r.step) console.log(`  단계: ${r.step}`);
  if (r.err) console.log(`  오류: ${r.err.slice(0, 200)}`);
  for (const l of r.detail || []) console.log(`    ${l.trim().slice(0, 160)}`);
  if (r.loc) console.log(`  위치: ${r.loc}`);
  const ctx = r.files.find((a) => /error-context/.test(a.name));
  if (ctx && existsSync(ctx.path)) {
    const lines = readFileSync(ctx.path, "utf8")
      .split("\n")
      .filter((l) => INTERACTIVE.test(l));
    if (lines.length) {
      console.log(
        `  실패 순간 화면 (${lines.length}줄 중 ${Math.min(30, lines.length)}줄, 전체 ${path.relative(".", ctx.path)}):`,
      );
      for (const l of lines.slice(0, 30)) console.log(`    ${l.trimEnd()}`);
    }
  }
  const shot = r.files.find((a) => /screenshot/.test(a.name));
  if (shot) console.log(`  캡처: ${path.relative(".", shot.path)}`);
}
const n = (st) => rows.filter((r) => r.status === st).length;
const ok =
  rows.length > 0 && n("unexpected") === 0 && n("expected") + n("flaky") > 0;
if (!rows.length)
  console.log(`'${grep}'에 맞는 테스트가 없습니다. 제목을 확인하세요`);
console.log(
  `${preview ? "미리보기" : "맥"} ${secs}초: 통과 ${n("expected") + n("flaky")}, 실패 ${n("unexpected")}, 건너뜀 ${n("skipped")} (전체 로그 test-results/qa-try.log, 필요하면 grep으로 일부만)`,
);

// 모두 건너뜀(앞 단계 값 없음)은 시도로 세지 않는다
if (!ok && rows.length && n("unexpected") === 0) {
  console.log("모두 건너뜀: 앞 단계부터 한 번 돌려 값을 남긴다");
  process.exit(1);
}

// 시도 기록과 5분 규칙
const triesFile = "test-results/qa-tries.jsonl";
const now = Date.now();
appendFileSync(triesFile, `${JSON.stringify({ at: now, grep, ok })}\n`);
const mine = readFileSync(triesFile, "utf8")
  .trim()
  .split("\n")
  .map((l) => JSON.parse(l))
  .filter((x) => x.grep === grep);
let streak = 0;
for (let i = mine.length - 1; i >= 0 && !mine[i].ok; i--) streak++;
if (ok) {
  if (mine.length > 1 && !mine.at(-2).ok) {
    try {
      execFileSync(
        "node",
        [
          "scripts/agent/state.mjs",
          "progress",
          `try ${grep.replace(/\\/g, "")} 통과`,
        ],
        { stdio: "ignore" },
      );
    } catch {
      /* 상태 파일이 없으면 건너뜀 */
    }
  }
} else {
  const first = mine[mine.length - streak].at;
  const mins = Math.round((now - first) / 60000);
  console.log(`시도: 이 단계 연속 실패 ${streak}번째, 첫 실패 뒤 ${mins}분`);
  if (streak >= MAX_TRIES || mins >= MAX_MINUTES)
    console.log(
      `→ 5분 규칙: 같은 단계에 ${MAX_TRIES}번 또는 ${MAX_MINUTES}분. 더 붙잡지 말고 qa.mjs hold QA-S0N "시도한 것, 남은 의심" 후 다른 시나리오로`,
    );
}
process.exit(ok ? 0 : 1);
