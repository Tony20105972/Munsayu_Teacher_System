// node --test: 점검 목록과 버그 기록을 임시 저장소에서 실제로 바꿔 본다
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, execSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, utimesSync, writeFileSync } from 'node:fs';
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

test('qa sync: 지금 앱 코드를 반영한 배포에서 서로 다른 실행 두 번 연속 통과해야 통과, 실패는 단계와 함께 보여만 준다', () => {
  const d = repo();
  mkdirSync(path.join(d, 'test-results'), { recursive: true });
  const head = execSync('git rev-parse HEAD', { cwd: d, encoding: 'utf8' }).trim();
  const spec = (title, ...statuses) => ({ title, tests: statuses.map((status, i) => ({ status, projectName: ['desktop', 'mobile'][i], results: [{ status: status === 'unexpected' ? 'failed' : 'passed', steps: status === 'unexpected' ? [{ title: '엑셀 내보내기', steps: [{ title: '링크 칸 확인', error: { message: 'x' } }] }] : [], error: status === 'unexpected' ? { message: '\u001b[31mError: expect(received).toBe(expected)\u001b[39m\nmore' } : undefined }] })) });
  const report = { suites: [{ file: 'A.spec.ts', specs: [spec('QA-A01 로그인', 'expected', 'expected'), spec('QA-A02 명단 올리기', 'expected', 'unexpected')], suites: [{ specs: [spec('QA-E01 배포', 'flaky')] }] }] };
  let bump = 0;
  const write = (sha) => {
    writeFileSync(path.join(d, 'test-results/qa-deployed.json'), JSON.stringify({ sha }));
    const t = Date.now() / 1000 + 5 + (bump += 1);
    writeFileSync(path.join(d, 'test-results/qa-report.json'), JSON.stringify(report));
    utimesSync(path.join(d, 'test-results/qa-report.json'), t, t);
  };
  write('0000000old');
  assert.throws(() => qa(d, 'sync'), /지금 앱 코드를 반영하기 전/); // 옛 배포 결과는 거부
  write(head);
  let out = qa(d, 'sync');
  assert.match(out, /1회 통과 \(한 번 더 돌려야 통과\): QA-E01, QA-A01/);
  assert.match(out, /실패 QA-A02 \[mobile\] 단계 '링크 칸 확인': Error: expect\(received\)\.toBe\(expected\)/);
  assert.match(qa(d, 'sync'), /통과 기록: 없음/); // 같은 실행 결과를 두 번 세지 않는다
  write(head);
  out = qa(d, 'sync');
  assert.match(out, /통과 기록: QA-E01, QA-A01/);
  assert.match(list(d), /- \[x\] QA-A01 .* \| 결과: 통과 \(e2e A\.spec\.ts › QA-A01 로그인, 2회 연속, 배포 \w{7}\)/);
  assert.match(list(d), /- \[x\] QA-E01 .*재시도 후 통과 있음/);
  assert.match(list(d), /- \[ \] QA-A02 명단 \| 확인: e2e \| 실패: 2@\d+\n/); // 실패는 자동으로 fail 처리하지 않고 연속 실패만 센다
  // 열린 버그가 있는 항목은 테스트가 통과해도 세지 않는다
  qa(d, 'fail', 'QA-A02', '번호 못 읽음');
  report.suites[0].specs[1] = spec('QA-A02 명단 올리기', 'expected', 'expected');
  write(head);
  assert.match(qa(d, 'sync'), /열린 버그가 있어 보류: QA-A02\(BUG-001\)/);
  qa(d, 'fixed', 'BUG-001', 'abc1234567', 'A.spec.ts: QA-A02');
  write(head); qa(d, 'sync', 'A');
  write(head);
  assert.match(qa(d, 'sync', 'A'), /통과 기록: QA-A02/);
  // 통과했던 항목이 다시 깨지면 남음으로 돌아간다 (회귀)
  report.suites[0].specs[0] = spec('QA-A01 로그인', 'unexpected');
  write(head);
  assert.match(qa(d, 'sync'), /실패 QA-A01/);
  assert.match(list(d), /- \[ \] QA-A01 .* \| 결과: 다시 실패/);
  // 기록, 문서만 바뀐 커밋은 같은 배포로 본다. 앱 코드(src 등)가 바뀌면 다시 배포를 기다려야 한다
  const commit = (file) => { mkdirSync(path.dirname(path.join(d, file)), { recursive: true }); writeFileSync(path.join(d, file), String(Math.random())); execSync(`git -c user.email=t@t -c user.name=t add -A && git -c user.email=t@t -c user.name=t commit -qm x`, { cwd: d }); };
  commit('docs/qa/note.md');
  write(head);
  assert.doesNotThrow(() => qa(d, 'sync'));
  commit('src/app/page.tsx');
  write(head);
  assert.throws(() => qa(d, 'sync'), /지금 앱 코드를 반영하기 전/);
});

test('qa sync: 서로 다른 실행에서 3번 연속 실패하면 보류하라고 알리고, 통과하면 실패 횟수를 지운다. 요약을 파일로 남긴다', () => {
  const d = repo();
  mkdirSync(path.join(d, 'test-results'), { recursive: true });
  const head = execSync('git rev-parse HEAD', { cwd: d, encoding: 'utf8' }).trim();
  const mk = (status) => ({ suites: [{ file: 'S.spec.ts', specs: [{ title: 'QA-A01 로그인', tests: [{ status, projectName: 'desktop', results: [{ status: status === 'unexpected' ? 'failed' : 'passed', steps: [], error: status === 'unexpected' ? { message: 'boom' } : undefined }] }] }] }] });
  let bump = 0;
  const write = (status) => {
    writeFileSync(path.join(d, 'test-results/qa-deployed.json'), JSON.stringify({ sha: head }));
    const t = Date.now() / 1000 + 5 + (bump += 1);
    writeFileSync(path.join(d, 'test-results/qa-report.json'), JSON.stringify(mk(status)));
    utimesSync(path.join(d, 'test-results/qa-report.json'), t, t);
  };
  write('unexpected'); assert.doesNotMatch(qa(d, 'sync'), /연속 실패/);
  assert.doesNotMatch(qa(d, 'sync'), /연속 실패/); // 같은 실행은 한 번만 센다
  write('unexpected'); assert.doesNotMatch(qa(d, 'sync'), /연속 실패/);
  write('unexpected'); assert.match(qa(d, 'sync'), /연속 실패: QA-A01\(3번\) → .*hold/);
  assert.match(readFileSync(path.join(d, 'test-results/qa-last-sync.txt'), 'utf8'), /배포 \w{7}\n.*\n실패 QA-A01/);
  write('expected'); qa(d, 'sync');
  assert.doesNotMatch(list(d), /QA-A01 [^\n]*실패: /);
});

test('qa brief: 지금 작업, 현황, 직전 sync와 진단을 한 화면에. 남은 것이 모두 보류면 결정 막힘을 알린다', () => {
  const d = repo();
  run(d, 'state.mjs', 'init', '5.5');
  let out = qa(d, 'brief');
  assert.match(out, /Phase 5\.5 running \| 다음 작업: 1\. 준비/);
  assert.match(out, /다음: QA-E01/);
  assert.match(out, /진단 기록 없음: pnpm qa:doctor/);
  mkdirSync(path.join(d, 'test-results'), { recursive: true });
  writeFileSync(path.join(d, 'test-results/qa-doctor.json'), JSON.stringify({ code: 1, at: '2026-12-18T10:00:00Z', results: [{ ok: false, who: '사람', msg: '점검 DB 로그인 실패' }] }));
  writeFileSync(path.join(d, 'test-results/qa-last-sync.txt'), '2026-12-18T10:01 배포 abc1234\n통과 기록: 없음\n');
  out = qa(d, 'brief');
  assert.match(out, /직전 진단 2026-12-18T10:00: 문제 있음 \(점검 DB 로그인 실패\)/);
  assert.match(out, /직전 sync 2026-12-18T10:01 배포 abc1234/);
  qa(d, 'pass', 'QA-E01', 'ok'); qa(d, 'hold', 'QA-A01', '정책 결정'); qa(d, 'hold', 'QA-A02', '정책 결정');
  out = qa(d, 'brief');
  assert.match(out, /보류: QA-A01 보류 \(정책 결정\)/);
  assert.match(out, /남은 시나리오가 모두 보류/);
});

test('qa measure: 느린 화면(중앙값)과 가로 넘침만 보여 준다', () => {
  const d = repo();
  mkdirSync(path.join(d, 'test-results'), { recursive: true });
  const row = (label, ms, overflow, project = 'desktop') => JSON.stringify({ label, project, path: `/${label}`, ms, overflow, shot: `s/${label}.png` });
  writeFileSync(path.join(d, 'test-results/qa-measure.jsonl'), [row('기록', 900, false), row('기록', 1000, false), row('리포트', 4000, false), row('리포트', 3500, false), row('명단', null, true, 'mobile')].join('\n'));
  const out = qa(d, 'measure');
  assert.match(out, /리포트 \[desktop\] \/리포트: 느림 중앙값 3500ms\(2회\)/);
  assert.match(out, /명단 \[mobile\] \/명단: 가로 넘침/);
  assert.doesNotMatch(out, /기록 \[desktop\]/);
  assert.match(out, /화면 3개 잼, 문제 2개/);
});

test('qa fail: 버그 번호는 파일 순서가 아니라 가장 큰 번호 다음 (기록 순서가 뒤섞여도 겹치지 않음)', () => {
  const d = repo();
  writeFileSync(path.join(d, 'docs/qa/bugs.md'), '# 버그 기록\n\n## BUG-006 낮음 고침 | QA-A01\n- 증상: x\n\n## BUG-005 높음 고침 | QA-A02\n- 증상: y\n');
  assert.match(qa(d, 'fail', 'QA-A01', '새 증상'), /BUG-007/);
});

test('qa sync: 단계 시나리오는 모든 단계가 돈 실행만 통과로 센다', () => {
  const d = repo();
  mkdirSync(path.join(d, 'test-results'), { recursive: true });
  const head = execSync('git rev-parse HEAD', { cwd: d, encoding: 'utf8' }).trim();
  const step = (k, status = 'expected') => ({ title: `QA-A01 [${k}/3] 단계`, tests: [{ status, projectName: 'desktop', results: [{ status: 'passed', steps: [] }] }] });
  let bump = 0;
  const write = (specs) => {
    writeFileSync(path.join(d, 'test-results/qa-deployed.json'), JSON.stringify({ sha: head }));
    const t = Date.now() / 1000 + 5 + (bump += 1);
    writeFileSync(path.join(d, 'test-results/qa-report.json'), JSON.stringify({ suites: [{ file: 'S.spec.ts', specs }] }));
    utimesSync(path.join(d, 'test-results/qa-report.json'), t, t);
  };
  write([step(2)]);
  assert.match(qa(d, 'sync'), /일부 단계만 돈 결과라 세지 않음: QA-A01\(1\/3단계\)/);
  write([step(1), step(2), step(3)]);
  assert.match(qa(d, 'sync'), /1회 통과 \(한 번 더 돌려야 통과\): QA-A01/);
});

test('qa brief와 doc-check: 커밋에 적힌 버그 번호가 bugs.md에 없으면 알리고, 점검 테스트의 고정 대기를 찾는다', async () => {
  const d = repo();
  execSync('git -c user.email=t@t -c user.name=t commit -q --allow-empty -m "fix(auth): x (BUG-S01-001)"', { cwd: d });
  assert.match(qa(d, 'brief'), /기록 안 된 버그 번호: BUG-S01-001/);
  writeFileSync(path.join(d, 'docs/qa/bugs.md'), '# 버그 기록\n\n## BUG-007 높음 열림 | QA-A01\n- 증상: x (커밋 표기 BUG-S01-001)\n');
  assert.doesNotMatch(qa(d, 'brief'), /기록 안 된 버그 번호/);
  mkdirSync(path.join(d, 'tests/qa/helpers'), { recursive: true });
  writeFileSync(path.join(d, 'tests/qa/S01-x.spec.ts'), 'await page.waitForTimeout(1000);\n// page.waitForTimeout(1) 주석은 괜찮다\n');
  writeFileSync(path.join(d, 'tests/qa/helpers/login.ts'), 'await page.waitForTimeout(1500);\n');
  process.env.COSMO_ROOT = d;
  const { qaTestViolations } = await import(`./lib.mjs?root=${Date.now()}`);
  delete process.env.COSMO_ROOT;
  assert.deepEqual(qaTestViolations().map((x) => x.split(' ')[0]), ['tests/qa/S01-x.spec.ts:1']);
});
