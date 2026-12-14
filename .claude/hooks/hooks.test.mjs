// node --test: 보호 훅과 컨텍스트 한도 훅
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, copyFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const here = path.dirname(new URL(import.meta.url).pathname);
function root() {
  const d = mkdtempSync(path.join(tmpdir(), 'hooks-'));
  mkdirSync(path.join(d, '.claude'), { recursive: true });
  copyFileSync(path.join(here, '..', 'budget.json'), path.join(d, '.claude', 'budget.json'));
  for (const f of ['prompts/feedback_v1.md', 'drizzle/0001_org.sql', 'docs/design/mockups/a.html', 'tests/guards/a.test.ts']) {
    mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); writeFileSync(path.join(d, f), 'x');
  }
  return d;
}
const hook = (d, name, input, extraEnv = {}) => {
  const o = execFileSync('node', [path.join(here, name)], { input: JSON.stringify(input), env: { ...process.env, HARNESS_HEADLESS: '', CLAUDE_PROJECT_DIR: d, ...extraEnv }, encoding: 'utf8' });
  return o ? JSON.parse(o).hookSpecificOutput : null;
};
const decision = (d, input) => hook(d, 'protect-files.mjs', input)?.permissionDecision ?? 'allow';

test('protect-files: 막을 것, 물을 것, 통과할 것', () => {
  const d = root();
  const cases = [
    [{ tool_name: 'Write', tool_input: { file_path: '.env.local' } }, 'deny'],
    [{ tool_name: 'Write', tool_input: { file_path: '.env.example' } }, 'allow'],
    [{ tool_name: 'Edit', tool_input: { file_path: 'prompts/feedback_v1.md' } }, 'deny'],
    [{ tool_name: 'Write', tool_input: { file_path: 'prompts/feedback_v2.md' } }, 'allow'],
    [{ tool_name: 'Edit', tool_input: { file_path: 'drizzle/0001_org.sql' } }, 'deny'],
    [{ tool_name: 'Edit', tool_input: { file_path: 'docs/design/mockups/a.html' } }, 'deny'],
    [{ tool_name: 'Edit', tool_input: { file_path: 'config/cosmo/message-format.json' } }, 'ask'],
    [{ tool_name: 'Edit', tool_input: { file_path: 'tests/guards/a.test.ts' } }, 'ask'],
    [{ tool_name: 'Edit', tool_input: { file_path: 'src/server/x.ts' } }, 'allow'],
    [{ tool_name: 'Bash', tool_input: { command: 'cat .env.local' } }, 'deny'],
    [{ tool_name: 'Bash', tool_input: { command: 'git push --force origin x' } }, 'deny'],
    [{ tool_name: 'Bash', tool_input: { command: 'git push origin main' } }, 'deny'],
    [{ tool_name: 'Bash', tool_input: { command: 'git push -u origin phase-3/lessons' } }, 'allow'],
    [{ tool_name: 'Bash', tool_input: { command: 'pnpm drizzle-kit push' } }, 'deny'],
  ];
  for (const [input, want] of cases) assert.equal(decision(d, input), want, JSON.stringify(input));
});

test('패키지 추가: 일반은 통과, 문자 발송과 AI SDK는 막음', () => {
  const d = root();
  const run = (command) => hook(d, 'protect-files.mjs', { tool_name: 'Bash', tool_input: { command } })?.permissionDecision ?? 'allow';
  assert.equal(run('pnpm add -D drizzle-kit vitest @electric-sql/pglite'), 'allow');
  assert.equal(run('pnpm add exceljs zod'), 'allow');
  assert.equal(run('pnpm add solapi'), 'deny');
  assert.equal(run('npm install @anthropic-ai/sdk'), 'deny');
});

test('병합: 대화형은 통과, --admin과 자동 실행은 막음', () => {
  const d = root();
  const merge = (command, env) => hook(d, 'protect-files.mjs', { tool_name: 'Bash', tool_input: { command } }, env)?.permissionDecision ?? 'allow';
  assert.equal(merge('gh pr merge 5 --merge --delete-branch'), 'allow');
  assert.equal(merge('gh pr merge 5 --merge --admin'), 'deny');
  assert.equal(merge('gh pr merge 5 --merge', { HARNESS_HEADLESS: '1' }), 'deny');
});

test('budget: 경고 → 정지 → 체크포인트 도구만 → 새 세션은 자유', () => {
  const d = root();
  const t = path.join(d, 't.jsonl');
  const at = (n) => writeFileSync(t, `{"type":"assistant","message":{"usage":{"input_tokens":1000,"cache_read_input_tokens":${n},"output_tokens":100}}}\n`);
  const post = (sid) => hook(d, 'budget.mjs', { hook_event_name: 'PostToolUse', session_id: sid, transcript_path: t });
  const pre = (sid, tool_name, tool_input) => hook(d, 'budget.mjs', { hook_event_name: 'PreToolUse', session_id: sid, tool_name, tool_input })?.permissionDecision ?? 'allow';
  at(50000); assert.equal(post('s1'), null);
  at(115000); assert.match(post('s1').additionalContext, /컨텍스트 경고/);
  at(118000); assert.equal(post('s1'), null);
  assert.equal(pre('s1', 'Bash', { command: 'pnpm test' }), 'allow');
  at(141000); assert.match(post('s1').additionalContext, /한도 초과/);
  assert.equal(pre('s1', 'Bash', { command: 'pnpm test' }), 'deny');
  assert.equal(pre('s1', 'Edit', { file_path: 'src/x.ts' }), 'deny');
  assert.equal(pre('s1', 'Edit', { file_path: 'docs/runs/phase-0/state.md' }), 'allow');
  assert.equal(pre('s1', 'Bash', { command: 'node scripts/agent/state.mjs note "x"' }), 'allow');
  assert.equal(pre('s1', 'Bash', { command: 'git commit -m x' }), 'allow');
  assert.equal(pre('s2', 'Bash', { command: 'pnpm test' }), 'allow');
});
