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

test("budget: 경고 → 정지 → 체크포인트 도구만 → 새 세션은 자유", () => {
  const d = root();
  const t = path.join(d, "t.jsonl");
  const at = (n) =>
    writeFileSync(
      t,
      `{"type":"assistant","message":{"usage":{"input_tokens":1000,"cache_read_input_tokens":${n},"output_tokens":100}}}\n`,
    );
  const post = (sid) =>
    hook(d, "budget.mjs", {
      hook_event_name: "PostToolUse",
      session_id: sid,
      transcript_path: t,
    });
  const pre = (sid, tool_name, tool_input) =>
    hook(d, "budget.mjs", {
      hook_event_name: "PreToolUse",
      session_id: sid,
      tool_name,
      tool_input,
    })?.permissionDecision ?? "allow";
  const { contextWindow, warnRatio, stopRatio } = JSON.parse(
    readFileSync(path.join(d, ".claude", "budget.json"), "utf8"),
  );
  const W = Math.round(contextWindow * warnRatio);
  const S = Math.round(contextWindow * stopRatio);
  at(50000);
  assert.equal(post("s1"), null);
  at(W + 5000);
  assert.match(post("s1").additionalContext, /컨텍스트 경고/);
  at(W + 8000);
  assert.equal(post("s1"), null);
  assert.equal(pre("s1", "Bash", { command: "pnpm test" }), "allow");
  at(S + 1000);
  assert.match(post("s1").additionalContext, /한도 초과/);
  assert.equal(pre("s1", "Bash", { command: "pnpm test" }), "deny");
  assert.equal(pre("s1", "Edit", { file_path: "src/x.ts" }), "deny");
  assert.equal(
    pre("s1", "Edit", { file_path: "docs/runs/phase-0/state.md" }),
    "allow",
  );
  assert.equal(
    pre("s1", "Bash", { command: 'node scripts/agent/state.mjs note "x"' }),
    "allow",
  );
  assert.equal(pre("s1", "Bash", { command: "git commit -m x" }), "allow");
  assert.equal(pre("s1", "Skill", { skill: "checkpoint" }), "allow");
  assert.equal(pre("s1", "Skill", { skill: "phase-close" }), "deny");
  assert.equal(pre("s2", "Bash", { command: "pnpm test" }), "allow");
});

test("budget: 한도는 contextWindow × warnRatio/stopRatio로 계산된다", () => {
  const d = root({
    contextWindow: 100000,
    calibratedModel: "claude-sonnet-5",
    warnRatio: 0.3,
    stopRatio: 0.4,
    warnEvery: 5000,
  });
  const t = path.join(d, "t.jsonl");
  const at = (n) =>
    writeFileSync(
      t,
      `{"type":"assistant","message":{"model":"claude-sonnet-5","usage":{"input_tokens":${n},"output_tokens":100}}}\n`,
    );
  const post = (sid) =>
    hook(d, "budget.mjs", {
      hook_event_name: "PostToolUse",
      session_id: sid,
      transcript_path: t,
    });
  at(29999);
  assert.equal(post("s1"), null); // warn 경계(30000) 아래
  at(30000);
  assert.match(post("s1").additionalContext, /컨텍스트 경고/); // warn = 100000 * 0.3
  at(34999);
  assert.equal(post("s1"), null); // stop 경계(40000) 아래, warnEvery(5000) 미달
  at(40000);
  assert.match(post("s1").additionalContext, /한도 초과/); // stop = 100000 * 0.4
});

test("budget: 모델이 바뀌면 세션당 한 번만 알리고 막지 않는다", () => {
  const d = root({
    contextWindow: 967000,
    calibratedModel: "claude-sonnet-5",
    warnRatio: 0.3,
    stopRatio: 0.4,
    warnEvery: 25000,
  });
  const t = path.join(d, "t.jsonl");
  const withModel = (model) =>
    writeFileSync(
      t,
      `{"type":"assistant","message":{"model":"${model}","usage":{"input_tokens":1000,"output_tokens":100}}}\n`,
    );
  const post = (sid) =>
    hook(d, "budget.mjs", {
      hook_event_name: "PostToolUse",
      session_id: sid,
      transcript_path: t,
    });
  withModel("claude-sonnet-5");
  assert.equal(post("s1"), null); // 맞춘 모델과 같으면 알림 없음
  withModel("claude-opus-5");
  assert.match(post("s1").additionalContext, /모델이 바뀜/);
  assert.equal(post("s1"), null); // 같은 세션 두 번째부터는 조용함
  assert.match(post("s2").additionalContext, /모델이 바뀜/); // 새 세션은 다시 알림
});

test("budget: contextWindow가 없으면 분명한 오류", () => {
  const d = root({ warnRatio: 0.3, stopRatio: 0.4 });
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
