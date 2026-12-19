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

const git = (d, cmd) => execSync(`git -c user.email=t@t -c user.name=t ${cmd}`, { cwd: d });

test('state: 세 세션 연속 진척 없으면 막힘, 커밋이나 점검 항목은 진척', () => {
  const d = repo();
  run(d, 'state.mjs', 'init', '0');
  run(d, 'state.mjs', 'start', '1'); run(d, 'state.mjs', 'done', '1', 'abcdef1234'); run(d, 'state.mjs', 'session-end', '한도');
  // 세션 2: 작업은 못 끝냈지만 커밋을 남김 → 진척
  run(d, 'state.mjs', 'show'); writeFileSync(path.join(d, 'a.txt'), 'a'); git(d, 'add -A'); git(d, 'commit -qm "wip(x): 반쯤"');
  run(d, 'state.mjs', 'session-end', '한도');
  // 세션 3: 점검 항목 하나 → 진척
  run(d, 'state.mjs', 'show'); run(d, 'state.mjs', 'progress', 'QA-A01'); run(d, 'state.mjs', 'session-end', '한도');
  // 세션 4~5: 조사만 (체크포인트 커밋은 진척 아님)
  for (let i = 0; i < 2; i++) {
    run(d, 'state.mjs', 'show'); run(d, 'state.mjs', 'note', '조사만 함');
    writeFileSync(path.join(d, `c${i}.txt`), 'c'); git(d, 'add -A'); git(d, 'commit -qm "chore(phase-0): 체크포인트"');
    run(d, 'state.mjs', 'session-end', '한도');
  }
  assert.match(run(d, 'state.mjs', 'show'), /running, 세션 6/);
  run(d, 'state.mjs', 'session-end', '한도');
  const show = run(d, 'state.mjs', 'show');
  assert.match(show, /blocked/); assert.match(show, /3세션 연속 진척 없음 \(작업 2\)/);
  const s = readFileSync(path.join(d, 'docs/runs/phase-0/state.md'), 'utf8');
  assert.match(s, /\| 2 \| .* \| 한도 \| {2}\| 1 \|/); // 세션 2: 커밋 1
  assert.match(s, /\| 3 \| .* \| 한도 \| QA-A01 \| 0 \|/);
});

test('state: 세션 끝에 마지막 토큰을 기록하고 stats로 요약', () => {
  const d = repo();
  run(d, 'state.mjs', 'init', '0');
  mkdirSync(path.join(d, '.claude'), { recursive: true });
  writeFileSync(path.join(d, '.claude/.budget-state.json'), '{"lastTokens": 187400}');
  run(d, 'state.mjs', 'done', '1', 'abcdef1234');
  assert.doesNotMatch(run(d, 'state.mjs', 'done', '2', 'bcdef12345'), /세션 작업 한도/); // 작업 수 제한은 없앴다
  run(d, 'state.mjs', 'session-end', '작업 완료');
  assert.match(readFileSync(path.join(d, 'docs/runs/phase-0/state.md'), 'utf8'), /\| 작업 완료 \| 1, 2 \| 0 \| 187k \|/);
  // 시작 토큰이 있으면 '시작→끝'
  writeFileSync(path.join(d, '.claude/.budget-state.json'), '{"startTokens": 231000, "lastTokens": 252000}');
  run(d, 'state.mjs', 'show'); run(d, 'state.mjs', 'progress', 'QA-A01'); run(d, 'state.mjs', 'session-end', '한도');
  assert.match(readFileSync(path.join(d, 'docs/runs/phase-0/state.md'), 'utf8'), /\| 한도 \| QA-A01 \| 0 \| 231k→252k \|/);
  const st = run(d, 'state.mjs', 'stats');
  assert.match(st, /시작 토큰 중앙값 231k/);
  assert.match(st, /세션 2개/); assert.match(st, /끝 토큰 중앙값 252k/); assert.match(st, /작업 완료 1/);
});

test('preflight와 state: 사이에 끼운 Phase 5.5', () => {
  const d = repo();
  const doc = (n, slug) => writeFileSync(path.join(d, `docs/plan/phases/phase-${n}-${slug}.md`), `# Phase ${n}\n\n## 작업 순서\n| # | 작업 | 확인 |\n|---|---|---|\n| 1 | a | b |\n\n## 완료 기준\n- x\n`);
  doc(5, 'report'); doc('5.5', 'qa'); doc(6, 'admin');
  mkdirSync(path.join(d, 'docs/reports'), { recursive: true });
  writeFileSync(path.join(d, 'docs/reports/phase-5.md'), '# 보고서');
  writeFileSync(path.join(d, 'package.json'), '{}');
  git(d, 'add -A'); git(d, 'commit -qm docs');
  const o = JSON.parse(run(d, 'preflight.mjs', '5.5'));
  assert.equal(o.ok, true); assert.equal(o.branch, 'phase-5.5/qa');
  // Phase 6은 5.5가 끝나야 시작
  const six = (() => { try { return run(d, 'preflight.mjs', '6'); } catch (e) { return e.stdout; } })();
  assert.match(six, /Phase 5\.5이 끝나지 않음/);
  run(d, 'state.mjs', 'init', '5.5');
  assert.match(run(d, 'state.mjs', 'show'), /Phase 5\.5 \(phase-5\.5\/qa\) running/);
});

test('phase-report: 사실 파일 생성', () => {
  const d = repo();
  run(d, 'state.mjs', 'init', '0');
  run(d, 'phase-report.mjs', '0');
  const f = readFileSync(path.join(d, 'docs/reports/phase-0.facts.md'), 'utf8');
  assert.match(f, /# Phase 0 사실 모음/); assert.match(f, /verify 통과/); assert.match(f, /세션 기록/);
});
