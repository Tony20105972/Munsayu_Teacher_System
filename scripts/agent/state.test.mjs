// node --test: preflight, state, phase-report를 임시 저장소에서 실제로 돌려 본다
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, execSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const here = path.dirname(new URL(import.meta.url).pathname);
function repo() {
  const d = mkdtempSync(path.join(tmpdir(), 'cosmo-'));
  mkdirSync(path.join(d, 'docs/plan/phases'), { recursive: true });
  writeFileSync(path.join(d, 'docs/plan/phases/phase-0-foundation.md'),
    '# Phase 0: 기반\n\n## 작업 순서\n| # | 작업 | 확인 |\n|---|---|---|\n| 1 | 설치 | typecheck |\n| 2 | 테스트 | pnpm test |\n\n## 완료 기준\n- verify 통과\n\n## 정할 것\n| 항목 | 기본값 | 표시 |\n|---|---|---|\n| Supabase 프로젝트 | 없음 | **멈춤** |\n| Node | 22 | 기본값 |\n');
  execSync('git init -q -b main && git -c user.email=t@t -c user.name=t add -A && git -c user.email=t@t -c user.name=t commit -qm init', { cwd: d });
  return d;
}
const run = (d, script, ...args) => execFileSync('node', [path.join(here, script), ...args], { cwd: d, env: { ...process.env, COSMO_ROOT: d }, encoding: 'utf8' });

test('preflight: 작업 수, 브랜치, 멈춤 항목', () => {
  const d = repo();
  const o = JSON.parse(run(d, 'preflight.mjs', '0'));
  assert.equal(o.ok, true); assert.equal(o.tasks, 2); assert.equal(o.branch, 'phase-0/foundation');
  assert.equal(o.unansweredStops, 1);
  mkdirSync(path.join(d, 'docs/runs/phase-0'), { recursive: true });
  writeFileSync(path.join(d, 'docs/runs/phase-0/answers.md'), '- Supabase 프로젝트: 개발용 만듦\n');
  execSync('git -c user.email=t@t -c user.name=t add -A && git -c user.email=t@t -c user.name=t commit -qm a', { cwd: d });
  assert.equal(JSON.parse(run(d, 'preflight.mjs', '0')).unansweredStops, 0);
});

test('preflight: 이전 Phase 미완료면 ok false', () => {
  const d = repo();
  writeFileSync(path.join(d, 'docs/plan/phases/phase-1-auth.md'), '# Phase 1\n\n## 작업 순서\n| # | 작업 | 확인 |\n|---|---|---|\n| 1 | a | b |\n');
  execSync('git -c user.email=t@t -c user.name=t add -A && git -c user.email=t@t -c user.name=t commit -qm b', { cwd: d });
  assert.throws(() => run(d, 'preflight.mjs', '1'));
});

test('state: init → start → done → 세션 끝 → 이어서 → finish', () => {
  const d = repo();
  run(d, 'state.mjs', 'init', '0');
  assert.match(run(d, 'state.mjs', 'show'), /다음: 1\. 설치/);
  run(d, 'state.mjs', 'start', '1');
  run(d, 'state.mjs', 'done', '1', 'abcdef1234');
  run(d, 'state.mjs', 'note', '2번 테스트 파일 반쯤');
  run(d, 'state.mjs', 'session-end', '한도');
  const show = run(d, 'state.mjs', 'show');
  assert.match(show, /세션 2/); assert.match(show, /다음: 2\./); assert.match(show, /지금 하던 일: - 2번 테스트 파일 반쯤/);
  assert.throws(() => run(d, 'state.mjs', 'finish'));
  run(d, 'state.mjs', 'done', '2', '1234567');
  run(d, 'state.mjs', 'finish');
  const s = readFileSync(path.join(d, 'docs/runs/phase-0/state.md'), 'utf8');
  assert.match(s, /^status: done$/m); assert.match(s, /커밋: abcdef1/); assert.match(s, /\| 1 \| .* \| 한도 \| 1 \|/);
});

test('state: block, unblock', () => {
  const d = repo();
  run(d, 'state.mjs', 'init', '0');
  run(d, 'state.mjs', 'block', '멈춤 항목 답 필요');
  assert.match(run(d, 'state.mjs', 'show'), /blocked.*\n.*\n.*\n막힌 것: - 멈춤 항목 답 필요|막힌 것: - 멈춤 항목 답 필요/);
  run(d, 'state.mjs', 'unblock');
  assert.match(run(d, 'state.mjs', 'show'), /running/);
});

test('state: 두 세션 연속 진척 없으면 막힘', () => {
  const d = repo();
  run(d, 'state.mjs', 'init', '0');
  run(d, 'state.mjs', 'start', '1'); run(d, 'state.mjs', 'done', '1', 'abcdef1234'); run(d, 'state.mjs', 'session-end', '한도');
  // 세션은 시작 훅의 show가 연다
  assert.match(run(d, 'state.mjs', 'show'), /세션 2/); run(d, 'state.mjs', 'note', '조사만 함'); run(d, 'state.mjs', 'session-end', '한도');
  assert.match(run(d, 'state.mjs', 'show'), /running, 세션 3/);
  run(d, 'state.mjs', 'note', '또 조사만 함'); run(d, 'state.mjs', 'session-end', '한도');
  const show = run(d, 'state.mjs', 'show');
  assert.match(show, /blocked/); assert.match(show, /두 세션 연속 완료한 작업 없음 \(작업 2\)/);
});

test('state: 세션당 작업 수 한도에 닿으면 체크포인트 안내', () => {
  const d = repo();
  run(d, 'state.mjs', 'init', '0');
  // budget.json이 없으면 기본 3개: 1개 끝나도 안내 없음
  assert.doesNotMatch(run(d, 'state.mjs', 'done', '1', 'abcdef1234'), /세션 작업 한도/);
  run(d, 'state.mjs', 'session-end', '작업 수'); run(d, 'state.mjs', 'show');
  mkdirSync(path.join(d, '.claude'), { recursive: true });
  writeFileSync(path.join(d, '.claude/budget.json'), '{"tasksPerSession": 1}');
  // 남은 작업이 없으면 안내 대신 닫기로 간다
  assert.doesNotMatch(run(d, 'state.mjs', 'done', '2', 'bcdef12345'), /세션 작업 한도/);
});

test('state: 한도 도달 시 남은 작업이 있으면 /checkpoint 안내', () => {
  const d = repo();
  mkdirSync(path.join(d, '.claude'), { recursive: true });
  writeFileSync(path.join(d, '.claude/budget.json'), '{"tasksPerSession": 1}');
  run(d, 'state.mjs', 'init', '0');
  assert.match(run(d, 'state.mjs', 'done', '1', 'abcdef1234'), /세션 작업 한도\(1개\) 도달.*\/checkpoint/);
});

test('phase-report: 사실 파일 생성', () => {
  const d = repo();
  run(d, 'state.mjs', 'init', '0');
  run(d, 'phase-report.mjs', '0');
  const f = readFileSync(path.join(d, 'docs/reports/phase-0.facts.md'), 'utf8');
  assert.match(f, /# Phase 0 사실 모음/); assert.match(f, /verify 통과/); assert.match(f, /세션 기록/);
});
