// node --test: 보호 훅과 컨텍스트 한도 훅
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  copyFileSync,
  readFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const here = path.dirname(new URL(import.meta.url).pathname);
function root(budgetOverride) {
  const d = mkdtempSync(path.join(tmpdir(), "hooks-"));
  mkdirSync(path.join(d, ".claude"), { recursive: true });
  if (budgetOverride) {
    writeFileSync(
      path.join(d, ".claude", "budget.json"),
      JSON.stringify(budgetOverride),
    );
  } else {
    copyFileSync(
      path.join(here, "..", "budget.json"),
      path.join(d, ".claude", "budget.json"),
    );
  }
  for (const f of [
    "prompts/feedback_v1.md",
    "drizzle/0001_org.sql",
    "docs/design/mockups/a.html",
    "tests/guards/a.test.ts",
  ]) {
    mkdirSync(path.dirname(path.join(d, f)), { recursive: true });
    writeFileSync(path.join(d, f), "x");
  }
  return d;
}
const hook = (d, name, input, extraEnv = {}) => {
  const o = execFileSync("node", [path.join(here, name)], {
    input: JSON.stringify(input),
    env: {
      ...process.env,
      HARNESS_HEADLESS: "",
      CLAUDE_PROJECT_DIR: d,
      ...extraEnv,
    },
    encoding: "utf8",
  });
  return o ? JSON.parse(o).hookSpecificOutput : null;
};
const decision = (d, input) =>
  hook(d, "protect-files.mjs", input)?.permissionDecision ?? "allow";

test("protect-files: 막을 것, 물을 것, 통과할 것", () => {
  const d = root();
  const cases = [
    [{ tool_name: "Write", tool_input: { file_path: ".env.local" } }, "deny"],
    [
      { tool_name: "Write", tool_input: { file_path: ".env.example" } },
      "allow",
    ],
    [
      {
        tool_name: "Edit",
        tool_input: { file_path: "prompts/feedback_v1.md" },
      },
      "deny",
    ],
    [
      {
        tool_name: "Write",
        tool_input: { file_path: "prompts/feedback_v2.md" },
      },
      "allow",
    ],
    [
      { tool_name: "Edit", tool_input: { file_path: "drizzle/0001_org.sql" } },
      "deny",
    ],
    [
      {
        tool_name: "Edit",
        tool_input: { file_path: "docs/design/mockups/a.html" },
      },
      "deny",
    ],
    [
      {
        tool_name: "Edit",
        tool_input: { file_path: "config/cosmo/message-format.json" },
      },
      "ask",
    ],
    [
      {
        tool_name: "Edit",
        tool_input: { file_path: "tests/guards/a.test.ts" },
      },
      "ask",
    ],
    [
      { tool_name: "Edit", tool_input: { file_path: "src/server/x.ts" } },
      "allow",
    ],
    [{ tool_name: "Bash", tool_input: { command: "cat .env.local" } }, "deny"],
    [
      {
        tool_name: "Bash",
        tool_input: { command: "git push --force origin x" },
      },
      "deny",
    ],
    [
      { tool_name: "Bash", tool_input: { command: "git push origin main" } },
      "deny",
    ],
    [
      {
        tool_name: "Bash",
        tool_input: { command: "git push -u origin phase-3/lessons" },
      },
      "allow",
    ],
    [
      { tool_name: "Bash", tool_input: { command: "pnpm drizzle-kit push" } },
      "deny",
    ],
  ];
  for (const [input, want] of cases)
    assert.equal(decision(d, input), want, JSON.stringify(input));
});

test("병합: 대화형은 통과, --admin과 자동 실행은 막음", () => {
  const d = root();
  const merge = (command, env) =>
    hook(
      d,
      "protect-files.mjs",
      { tool_name: "Bash", tool_input: { command } },
      env,
    )?.permissionDecision ?? "allow";
  assert.equal(merge("gh pr merge 5 --merge --delete-branch"), "allow");
  assert.equal(merge("gh pr merge 5 --merge --admin"), "deny");
  assert.equal(
    merge("gh pr merge 5 --merge", { HARNESS_HEADLESS: "1" }),
    "deny",
  );
});

// 대화 기록 파일과 훅 호출 도우미. now는 HARNESS_NOW(밀리초)로 넘긴다
function budgetRig(d) {
  const t = path.join(d, "t.jsonl");
  const at = (n, model = "claude-sonnet-5") =>
    writeFileSync(
      t,
      `{"type":"assistant","message":{"model":"${model}","usage":{"input_tokens":1000,"cache_read_input_tokens":${n - 1000},"output_tokens":100}}}\n`,
    );
  const post = (sid, extra = {}, now = 0) =>
    hook(
      d,
      "budget.mjs",
      {
        hook_event_name: "PostToolUse",
        session_id: sid,
        transcript_path: t,
        ...extra,
      },
      now ? { HARNESS_NOW: String(now) } : {},
    );
  const pre = (sid, tool_name, tool_input, now = 0) =>
    hook(
      d,
      "budget.mjs",
      { hook_event_name: "PreToolUse", session_id: sid, tool_name, tool_input },
      now ? { HARNESS_NOW: String(now) } : {},
    )?.permissionDecision ?? "allow";
  return { at, post, pre };
}
const BASE = {
  contextWindow: 967000,
  calibratedModel: "claude-sonnet-5",
  warnTokens: 200000,
  stopTokens: 300000,
  maxWarnRatio: 0.5,
  maxStopRatio: 0.7,
  warnEvery: 25000,
  stallMinutes: 12,
};

test("budget: 마무리 → 정지 → 체크포인트 도구만 → 새 세션은 자유", () => {
  const d = root();
  const { at, post, pre } = budgetRig(d);
  const cfg = JSON.parse(
    readFileSync(path.join(d, ".claude", "budget.json"), "utf8"),
  );
  const W = Math.min(cfg.warnTokens, cfg.contextWindow * cfg.maxWarnRatio);
  const S = Math.min(cfg.stopTokens, cfg.contextWindow * cfg.maxStopRatio);
  at(30000); // 새 대화 크기: 시작 경고 없음
  assert.equal(post("s1"), null);
  at(W + 5000);
  assert.match(post("s1").additionalContext, /컨텍스트 마무리 구간/);
  at(W + 8000);
  assert.equal(post("s1"), null); // warnEvery 미달
  assert.equal(pre("s1", "Bash", { command: "pnpm test" }), "allow");
  at(S + 1000);
  assert.match(post("s1").additionalContext, /한도 초과/);
  assert.equal(pre("s1", "Bash", { command: "pnpm test" }), "deny");
  assert.equal(pre("s1", "Edit", { file_path: "src/x.ts" }), "deny");
  for (const f of ["docs/runs/phase-0/state.md", "docs/qa/checklist.md"])
    assert.equal(pre("s1", "Edit", { file_path: f }), "allow", f);
  for (const c of [
    'node scripts/agent/state.mjs note "x"',
    'node scripts/agent/qa.mjs hold QA-A01 "x"',
    "git commit -m x",
  ])
    assert.equal(pre("s1", "Bash", { command: c }), "allow", c);
  assert.equal(pre("s1", "Skill", { skill: "checkpoint" }), "allow");
  assert.equal(pre("s1", "Skill", { skill: "phase-close" }), "deny");
  assert.equal(pre("s2", "Bash", { command: "pnpm test" }), "allow");
});

test("budget: 절대값과 창 비율 상한 중 작은 쪽이 한도", () => {
  // 큰 창: 절대값(200k/300k)이 한도
  let d = root(BASE);
  let r = budgetRig(d);
  r.at(199999);
  assert.equal(r.post("s1"), null);
  r.at(200000);
  assert.match(r.post("s1").additionalContext, /마무리 200k, 정지 300k/);
  r.at(300000);
  assert.match(r.post("s1").additionalContext, /한도 초과/);
  // 작은 창(200k): 50%/70%가 한도
  d = root({ ...BASE, contextWindow: 200000 });
  r = budgetRig(d);
  r.at(99999);
  assert.equal(r.post("s1"), null);
  r.at(100000);
  assert.match(r.post("s1").additionalContext, /마무리 100k, 정지 140k/);
  r.at(140000);
  assert.match(r.post("s1").additionalContext, /한도 초과/);
});

test("budget: 진척 감시는 느린 명령 시간을 빼고, 커밋하면 다시 잰다", () => {
  const d = root(BASE);
  const { at, post, pre } = budgetRig(d);
  const min = 60000;
  const T = 1_000_000_000_000;
  at(60000);
  assert.equal(post("s1", { tool_name: "Read" }, T), null); // 세션 시작
  // 10분 동안 테스트 대기: 진척 시간에서 뺀다
  pre("s1", "Bash", { command: "pnpm verify" }, T + 1 * min);
  const bash = (command) => ({ tool_name: "Bash", tool_input: { command } });
  assert.equal(post("s1", bash("pnpm verify"), T + 11 * min), null);
  assert.equal(post("s1", { tool_name: "Read" }, T + 20 * min), null); // 실제 일한 시간 10분
  assert.match(
    post("s1", { tool_name: "Read" }, T + 23 * min).additionalContext,
    /진척 감시: 약 13분째/,
  );
  assert.equal(post("s1", { tool_name: "Read" }, T + 25 * min), null); // 한 번 알리면 stallMinutes 동안 조용
  // 커밋하면 시계가 다시 시작
  assert.equal(
    post("s1", bash('git commit -m "fix(x): y"'), T + 26 * min),
    null,
  );
  assert.equal(post("s1", { tool_name: "Read" }, T + 37 * min), null);
  assert.match(
    post("s1", { tool_name: "Read" }, T + 38 * min).additionalContext,
    /진척 감시: 약 12분째/,
  );
  // 체크포인트 커밋은 진척이 아니다
  assert.equal(
    post(
      "s1",
      bash('git commit -m "chore(phase-5.5): 체크포인트"'),
      T + 39 * min,
    ),
    null,
  );
  assert.match(
    post("s1", { tool_name: "Read" }, T + 50 * min).additionalContext,
    /진척 감시/,
  );
  // 점검 항목 기록도 진척
  assert.equal(
    post(
      "s1",
      bash('node scripts/agent/qa.mjs pass QA-A01 "e2e"'),
      T + 51 * min,
    ),
    null,
  );
  assert.equal(post("s1", { tool_name: "Read" }, T + 62 * min), null);
});

test("budget: 모델이 바뀌면 세션당 한 번만 알리고 막지 않는다", () => {
  const d = root(BASE);
  const { at, post } = budgetRig(d);
  at(1000);
  assert.equal(post("s1"), null); // 맞춘 모델과 같으면 알림 없음
  at(1000, "claude-opus-5");
  assert.match(post("s1").additionalContext, /모델이 바뀜/);
  assert.equal(post("s1"), null); // 같은 세션 두 번째부터는 조용함
  assert.match(post("s2").additionalContext, /모델이 바뀜/); // 새 세션은 다시 알림
});

test("budget: 세션 끝 기록용 토큰을 남긴다", () => {
  const d = root(BASE);
  const { at, post } = budgetRig(d);
  at(123000);
  post("s1");
  const f = JSON.parse(
    readFileSync(path.join(d, ".claude", ".budget-state.json"), "utf8"),
  );
  assert.equal(f.lastTokens, 123000);
});

test("budget: contextWindow가 없으면 분명한 오류", () => {
  const d = root({ warnTokens: 1, stopTokens: 2 });
  const t = path.join(d, "t.jsonl");
  writeFileSync(
    t,
    '{"type":"assistant","message":{"usage":{"input_tokens":100,"output_tokens":10}}}\n',
  );
  assert.throws(() =>
    hook(d, "budget.mjs", {
      hook_event_name: "PostToolUse",
      session_id: "s1",
      transcript_path: t,
    }),
  );
});

test("budget: 같은 대화에서 세션을 끝낸 뒤에는 체크포인트 도구만, /clear(새 대화)면 다시 자유", () => {
  const d = root(BASE);
  const { at, post, pre } = budgetRig(d);
  at(150000);
  const bash = (command) => ({ tool_name: "Bash", tool_input: { command } });
  post("s1", bash('node scripts/agent/state.mjs session-end "한도"'));
  assert.equal(pre("s1", "Bash", { command: "git commit -m x" }), "allow");
  assert.equal(pre("s1", "Bash", { command: "git push" }), "allow");
  const denied = hook(d, "budget.mjs", {
    hook_event_name: "PreToolUse",
    session_id: "s1",
    tool_name: "Bash",
    tool_input: { command: "pnpm qa:e2e" },
  });
  assert.equal(denied.permissionDecision, "deny");
  assert.match(denied.permissionDecisionReason, /\/clear 후 이어서/);
  // 새 대화(/clear)는 session-start 훅이 표시를 비운다
  hook(d, "session-start.mjs", {
    hook_event_name: "SessionStart",
    source: "clear",
    session_id: "s1",
  });
  assert.equal(pre("s1", "Bash", { command: "pnpm qa:e2e" }), "allow");
});

test("budget: 시작 토큰을 남기고, 이미 마무리 구간으로 시작하면 /clear를 권한다", () => {
  const d = root(BASE);
  const { at, post } = budgetRig(d);
  at(230000);
  assert.match(post("s9").additionalContext, /이미 약 230k 토큰으로 시작/);
  const f = JSON.parse(
    readFileSync(path.join(d, ".claude", ".budget-state.json"), "utf8"),
  );
  assert.equal(f.startTokens, 230000);
});

test("budget: startWarnTokens(50k)를 넘겨 시작하면 /clear를 권하고, 새 대화 크기(30k 안팎)면 조용하다", () => {
  const d = root({ ...BASE, startWarnTokens: 50000 });
  const { at, post } = budgetRig(d);
  at(87000);
  assert.match(
    post("s1").additionalContext,
    /이미 약 87k 토큰으로 시작.*\/clear/,
  );
  const d2 = root({ ...BASE, startWarnTokens: 50000 });
  const r2 = budgetRig(d2);
  r2.at(31000);
  assert.equal(r2.post("s1"), null);
});
