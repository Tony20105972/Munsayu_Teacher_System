// node --test: 점검 목록과 버그 기록을 임시 저장소에서 실제로 바꿔 본다
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, execSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const here = path.dirname(new URL(import.meta.url).pathname);
function repo() {
  const d = mkdtempSync(path.join(tmpdir(), 'qa-'));
  mkdirSync(path.join(d, 'docs/qa'), { recursive: true });
  mkdirSync(path.join(d, 'docs/plan/phases'), { recursive: true });
  writeFileSync(path.join(d, 'docs/qa/checklist.md'), '# 점검 목록\n\n## E 배포 환경\n- [ ] QA-E01 배포 성공 | 확인: 상태\n\n## A 전체 흐름\n- [ ] QA-A01 로그인 | 확인: e2e\n- [ ] QA-A02 명단 | 확인: e2e\n\n## H 사람 확인\n- [ ] QA-H01 문자 수신 | 확인: 사용자\n');
  writeFileSync(path.join(d, 'docs/qa/bugs.md'), '# 버그 기록\n');
  writeFileSync(path.join(d, 'docs/plan/phases/phase-5.5-qa.md'), '# Phase 5.5\n\n## 작업 순서\n| # | 작업 | 확인 |\n|---|---|---|\n| 1 | 준비 | x |\n');
  execSync('git init -q -b main && git -c user.email=t@t -c user.name=t add -A && git -c user.email=t@t -c user.name=t commit -qm init', { cwd: d });
  return d;
}
const run = (d, script, ...args) => execFileSync('node', [path.join(here, script), ...args], { cwd: d, env: { ...process.env, COSMO_ROOT: d }, encoding: 'utf8' });
const qa = (d, ...args) => run(d, 'qa.mjs', ...args);
const list = (d) => readFileSync(path.join(d, 'docs/qa/checklist.md'), 'utf8');
const bugs = (d) => readFileSync(path.join(d, 'docs/qa/bugs.md'), 'utf8');

test('qa: 순서대로 다음 항목, 사람 확인은 건너뜀', () => {
  const d = repo();
  assert.match(qa(d, 'show'), /다음: QA-E01/);
  qa(d, 'pass', 'QA-E01', 'deploy ok');
  assert.match(qa(d, 'show'), /다음: QA-A01/);
  qa(d, 'pass', 'QA-A01', 'e2e A01'); qa(d, 'pass', 'QA-A02', 'e2e A02');
  const s = qa(d, 'show');
  assert.match(s, /남은 점검 항목 없음/); assert.match(s, /H 사람 확인: .*남음 1 \(사람 확인\)/);
  assert.match(qa(d, 'show', 'A'), /관점 A 끝/);
  assert.match(list(d), /- \[x\] QA-A01 로그인 \| 확인: e2e \| 결과: 통과 \(e2e A01\)/);
});

test('qa: 실패 → 버그 → 고침(테스트 필수) → 재확인 → 통과', () => {
  const d = repo();
  assert.match(qa(d, 'fail', 'QA-A02', '번호 열을 못 찾음', '높음'), /BUG-001 \(높음\)/);
  assert.match(bugs(d), /## BUG-001 높음 열림 \| QA-A02\n- 증상: 번호 열을 못 찾음/);
  assert.match(qa(d, 'show', 'A'), /열린 버그: BUG-001\(높음, QA-A02\)/);
  assert.throws(() => qa(d, 'pass', 'QA-A02', 'x')); // 열린 버그가 있으면 통과 못 함
  assert.throws(() => qa(d, 'fixed', 'BUG-001', 'abcdef1234')); // 재발 방지 테스트 없으면 못 닫음
  qa(d, 'fixed', 'BUG-001', 'abcdef1234', 'roster.test.ts: 숫자 칸 번호');
  assert.match(bugs(d), /## BUG-001 높음 고침 \| QA-A02\n- 증상: .*\n- 재현: \n- 원인: \n- 수정: abcdef1\n- 재발 방지 테스트: roster.test.ts: 숫자 칸 번호/);
  assert.match(list(d), /- \[ \] QA-A02 .* \| 버그: BUG-001 \| 결과: 재확인 필요 \(BUG-001 고침\)/);
  qa(d, 'pass', 'QA-A02', 'e2e 재확인');
  assert.match(list(d), /- \[x\] QA-A02 .* \| 버그: BUG-001 \| 결과: 통과/);
  // 두 번째 버그는 번호가 이어진다
  assert.match(qa(d, 'fail', 'QA-E01', '양식 파일 없음'), /BUG-002 \(중간\)/);
});

test('qa: 보류, 항목 추가, 개인정보 거부', () => {
  const d = repo();
  qa(d, 'fail', 'QA-A01', '세션 끊김');
  qa(d, 'hold', 'QA-A01', '인증 방식 결정 필요');
  assert.match(bugs(d), /## BUG-001 중간 보류 \| QA-A01/);
  assert.match(list(d), /- \[~\] QA-A01 .* \| 결과: 보류 \(인증 방식 결정 필요\)/);
  assert.match(qa(d, 'add', 'A', '형제 명단 | 확인: 통합 테스트'), /QA-A03 추가/);
  assert.match(list(d), /QA-A02 명단 \| 확인: e2e\n- \[ \] QA-A03 형제 명단 \| 확인: 통합 테스트\n/);
  assert.throws(() => qa(d, 'fail', 'QA-A02', '010-1234-5678 번호가 안 읽힘'));
  assert.doesNotThrow(() => qa(d, 'fail', 'QA-A02', '010-0000-0012 번호가 안 읽힘'));
});

test('qa: 진행 중인 Phase의 세션 기록에 진척으로 남긴다', () => {
  const d = repo();
  run(d, 'state.mjs', 'init', '5.5');
  qa(d, 'pass', 'QA-E01', 'ok');
  qa(d, 'fail', 'QA-A01', 'x');
  assert.match(readFileSync(path.join(d, 'docs/runs/phase-5.5/state.md'), 'utf8'), /\| 1 \| [^|]+ \| {2}\| {2}\| QA-E01, QA-A01 \|/);
});
