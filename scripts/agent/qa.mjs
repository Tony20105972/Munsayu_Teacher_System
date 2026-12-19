#!/usr/bin/env node
// 점검 목록(docs/qa/checklist.md)과 버그 기록(docs/qa/bugs.md) 관리. 손으로 고치지 않고 이 스크립트로만 바꾼다.
// 사용:
//   show [관점]                      관점별 현황, 열린 버그, 다음 항목
//   pass QA-A01 "증거"               통과 (증거: 테스트 이름, 명령 결과 한 줄, 캡처 경로)
//   fail QA-A01 "증상" [높음|중간|낮음]  실패 → BUG-NNN 생성 (기본 중간)
//   fixed BUG-001 <커밋> "재발 방지 테스트"  고침 → 연결된 항목을 '재확인 필요'로 되돌림
//   hold QA-A01 "이유나 질문"         보류 (사람 결정이 필요하거나 한 세션에 못 고침)
//   add A "내용 | 확인: 방법"         관점에 새 항목 추가
//   sync [관점]                      Playwright 결과(test-results/qa-report.json)로 통과 항목을 자동 기록, 실패만 짧게 보여 줌
//                                    서로 다른 실행에서 두 번 연속 통과해야 통과 (한 번은 '연속: 1')
//                                    테스트 제목에 항목 ID(QA-A04)를 넣는다. 미리보기가 지금 커밋을 반영한 뒤(wait-deploy) 돈 결과만 받는다
//                                    같은 항목이 서로 다른 실행에서 3번 연속 실패하면 hold하라고 알린다 (고치기 2번 실패 = 이 세션에서 붙잡지 않는다)
//                                    요약은 test-results/qa-last-sync.txt에도 남는다 (brief가 읽음)
//                                    단계로 나눈 시나리오(제목 "QA-S01 [3/8] …")는 1~8단계가 모두 돈 실행만 센다 (qa:try로 한 단계만 돌린 결과는 기록 안 함)
//   brief                            세션 시작용 한 화면 요약: 지금 작업, 시나리오 현황, 직전 sync, 진단, 열린 버그, 보류. 문서를 다시 읽지 않는다
//   measure                          지나가며 잰 결과(test-results/qa-measure.jsonl) 요약: 느린 화면, 넘치는 화면만
// 바꿀 때마다 진행 중인 Phase의 세션 기록에 진척으로 남긴다 (state.mjs progress).
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { rel, sameApp, sh, unrecordedBugIds } from './lib.mjs';

const [cmd, a, b, c] = process.argv.slice(2);
const LIST = rel('docs/qa/checklist.md');
const BUGS = rel('docs/qa/bugs.md');
const ITEM = /^- \[( |x|!|~)\] (QA-([A-Z])\d{2}) (.*)$/;
const SECTION = /^## ([A-Z]) (.+)$/;
const HUMAN = 'H'; // 사람만 할 수 있는 확인 (실기기, 클래스데이 실제 발송)
const LEVELS = ['높음', '중간', '낮음'];
const fail = (m) => { console.error(m); process.exit(1); };

// 공개 저장소에 들어가는 기록이다: 실제처럼 보이는 휴대폰 번호는 받지 않는다 (가짜는 010-0000-00xx)
function noPii(text) {
  for (const m of String(text).matchAll(/01[016789][-\s]?\d{3,4}[-\s]?\d{4}/g)) {
    if (!/^010[-\s]?0000[-\s]?00\d\d$/.test(m[0])) fail('전화번호처럼 보이는 값이 있습니다. 기록에는 학생 이름, 전화번호를 쓰지 않습니다 (가짜 번호는 010-0000-00xx).');
  }
}

function readList() {
  if (!existsSync(LIST)) fail('docs/qa/checklist.md 없음');
  const lines = readFileSync(LIST, 'utf8').split('\n');
  const sections = [];
  const items = [];
  lines.forEach((l, i) => {
    const s = l.match(SECTION);
    if (s) sections.push({ key: s[1], title: s[2] });
    const m = l.match(ITEM);
    if (m) items.push({ line: i, mark: m[1], id: m[2], sec: m[3], rest: m[4] });
  });
  return { lines, sections, items };
}
const writeList = (L) => writeFileSync(LIST, L.lines.join('\n'));

// rest = "내용 | 확인: 방법 | 버그: BUG-001 | 결과: ..." 에서 필드 바꾸기
function setField(rest, key, value) {
  const parts = rest.split(' | ');
  const i = parts.findIndex((p) => p.startsWith(`${key}: `));
  if (value === null) { if (i >= 0) parts.splice(i, 1); return parts.join(' | '); }
  if (i >= 0) parts[i] = `${key}: ${value}`; else parts.push(`${key}: ${value}`);
  return parts.join(' | ');
}
const getField = (rest, key) => (rest.split(' | ').find((p) => p.startsWith(`${key}: `)) || '').slice(key.length + 2);
function update(L, item, mark, rest) {
  item.mark = mark; item.rest = rest;
  L.lines[item.line] = `- [${mark}] ${item.id} ${rest}`;
}
function findItem(L, id) {
  const it = L.items.find((x) => x.id === id);
  if (!it) fail(`항목 ${id} 없음`);
  return it;
}

function readBugs() {
  const md = existsSync(BUGS) ? readFileSync(BUGS, 'utf8') : '# 버그 기록\n';
  const bugs = [...md.matchAll(/^## (BUG-(\d{3})) (높음|중간|낮음) (열림|고침|보류) \| (QA-[A-Z]\d{2})$/gm)]
    .map((m) => ({ id: m[1], no: Number(m[2]), level: m[3], status: m[4], item: m[5] }));
  return { md, bugs };
}

function progress(label) {
  const cur = rel('docs/runs/current');
  if (!existsSync(cur)) return;
  try { execFileSync('node', [path.join(path.dirname(new URL(import.meta.url).pathname), 'state.mjs'), 'progress', label], { stdio: 'ignore', env: process.env }); } catch { /* 상태 파일이 없으면 건너뜀 */ }
}

function show(only) {
  const L = readList();
  const { bugs } = readBugs();
  const order = L.sections.map((s) => s.key);
  for (const s of L.sections) {
    if (only && s.key !== only) continue;
    const its = L.items.filter((x) => x.sec === s.key);
    const n = (m) => its.filter((x) => x.mark === m).length;
    console.log(`${s.key} ${s.title}: 통과 ${n('x')}, 실패 ${n('!')}, 보류 ${n('~')}, 남음 ${n(' ')}${s.key === HUMAN ? ' (사람 확인)' : ''}`);
  }
  const open = bugs.filter((x) => x.status === '열림' && (!only || x.item.startsWith(`QA-${only}`)));
  if (open.length) console.log(`열린 버그: ${open.map((x) => `${x.id}(${x.level}, ${x.item})`).join(', ')} → 먼저 고친다`);
  const pool = L.items.filter((x) => x.sec !== HUMAN && (!only || x.sec === only));
  const next = pool.filter((x) => x.mark === ' ').sort((x, y) => order.indexOf(x.sec) - order.indexOf(y.sec) || x.line - y.line)[0];
  if (next) console.log(`다음: ${next.id} ${next.rest}`);
  else if (only) console.log(pool.some((x) => x.mark === '!') ? `관점 ${only}: 남은 항목 없음, 실패 항목의 버그를 고쳐야 끝남` : `관점 ${only} 끝: 남은 항목 0, 실패 0`);
  else console.log('남은 점검 항목 없음');
}

const PASSES_NEEDED = 2; // 우연한 통과를 거르려고 서로 다른 실행에서 연속 두 번
const FAILS_TO_HOLD = 3; // 서로 다른 실행에서 연속 세 번 실패(= 고치기 두 번이 안 통함)면 붙잡지 말고 보류

// 실패한 가장 안쪽 단계(test.step)의 제목: 시나리오 어디서 깨졌는지
function failedStep(steps) {
  for (const st of steps || []) {
    const inner = failedStep(st.steps);
    if (inner) return inner;
    if (st.error) return st.title;
  }
  return '';
}

const ANSI = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, 'g'); // 터미널 색 코드

// Playwright json 결과에서 항목 ID별 결과를 모은다. 한 항목에 테스트가 여럿이면(휴대폰, PC 등) 전부 통과해야 통과
function collectResults(report) {
  const byId = new Map();
  const walk = (suite, file) => {
    const f = suite.file || file;
    for (const spec of suite.specs || []) {
      const ids = [...new Set(String(spec.title).match(/QA-[A-Z]\d{2}/g) || [])];
      for (const t of spec.tests || []) {
        const last = (t.results || []).at(-1) || {};
        const err = String(last.error?.message || last.errors?.[0]?.message || '').replace(ANSI, '').split('\n').find((l) => l.trim()) || '';
        // 실패한 화면의 캡처와 페이지 구조 요약(Playwright가 남김): 앱을 의심하기 전에 테스트가 본 화면부터 본다
        const step = failedStep(last.steps);
        const shots = (last.attachments || []).filter((x) => x.path && /screenshot|error-context/.test(x.name)).map((x) => path.relative(rel('.'), x.path));
        for (const id of ids) {
          if (!byId.has(id)) byId.set(id, []);
          byId.get(id).push({ status: t.status, title: spec.title, file: f, project: t.projectName, err: err.trim().slice(0, 160), shots, step });
        }
      }
    }
    for (const s of suite.suites || []) walk(s, f);
  };
  for (const s of report.suites || []) walk(s, s.file);
  return byId;
}

function sync(only) {
  const reportPath = rel('test-results/qa-report.json');
  const deployedPath = rel('test-results/qa-deployed.json');
  if (!existsSync(reportPath)) fail('test-results/qa-report.json 없음: pnpm qa:e2e를 먼저 돌리세요');
  if (!existsSync(deployedPath)) fail('배포 확인 기록 없음: node scripts/qa/wait-deploy.mjs를 먼저 돌리세요');
  // 옛 배포를 보고 통과 처리하지 않게: 확인한 배포가 지금 커밋이고, 결과는 그 확인 뒤에 만들어져야 한다
  const deployed = JSON.parse(readFileSync(deployedPath, 'utf8'));
  const head = sh('git rev-parse HEAD');
  // 기록, 테스트, 문서만 바뀐 커밋은 같은 배포로 본다 (앱 코드 APP_PATHS가 같으면)
  if (!sameApp(deployed.sha, head)) fail(`미리보기가 지금 앱 코드를 반영하기 전 결과입니다 (확인한 커밋 ${String(deployed.sha).slice(0, 7)}, 지금 ${head.slice(0, 7)}). 푸시하고 wait-deploy 후 다시 돌리세요.`);
  if (statSync(reportPath).mtimeMs < statSync(deployedPath).mtimeMs) fail('결과가 배포 확인보다 먼저 만들어졌습니다. pnpm qa:e2e를 다시 돌리세요.');
  const byId = collectResults(JSON.parse(readFileSync(reportPath, 'utf8')));
  const L = readList();
  const { bugs } = readBugs();
  const runId = String(Math.round(statSync(reportPath).mtimeMs));
  const lines = [];
  const say = (m) => { lines.push(m); console.log(m); };
  const stuck = [];
  const partial = [];
  const passed = [];
  const once = [];
  const failed = [];
  const blocked = [];
  for (const it of L.items) {
    if (only && it.sec !== only) continue;
    const rs = byId.get(it.id);
    if (!rs) continue;
    const bad = rs.filter((r) => r.status === 'unexpected');
    if (rs.every((r) => r.status === 'skipped')) continue;
    // 단계 시나리오: 실패가 없는데 일부 단계만 돌았으면(한 단계만 골라 돌림) 통과로 세지 않는다
    const steps = rs.map((r) => String(r.title).match(/\[(\d+)\/(\d+)\]/)).filter(Boolean);
    if (!bad.length && steps.length) {
      const total = Math.max(...steps.map((m) => Number(m[2])));
      const ran = new Set(rs.filter((r) => r.status !== 'skipped').map((r) => (String(r.title).match(/\[(\d+)\//) || [])[1]));
      if (ran.size < total) { partial.push(`${it.id}(${ran.size}/${total}단계)`); continue; }
    }
    if (bad.length) {
      failed.push({ it, bad });
      let rest = it.rest;
      // 통과했던 항목이 다시 깨지면(회귀) 남음으로 되돌리고 연속 횟수를 지운다
      if (getField(rest, '연속') || it.mark === 'x') rest = setField(setField(rest, '연속', null), '결과', '다시 실패');
      // 연속 실패 세기 (같은 실행은 한 번만)
      const [fc, fRun] = getField(rest, '실패').split('@');
      if (fRun !== runId) {
        const f = (Number(fc) || 0) + 1;
        rest = setField(rest, '실패', `${f}@${runId}`);
        if (f >= FAILS_TO_HOLD) stuck.push(`${it.id}(${f}번)`);
      }
      if (rest !== it.rest) update(L, it, it.mark === 'x' ? ' ' : it.mark, rest);
      continue;
    }
    if (getField(it.rest, '실패')) update(L, it, it.mark, setField(it.rest, '실패', null));
    if (it.mark === 'x') continue;
    const linked = getField(it.rest, '버그').split(', ').filter(Boolean);
    const open = bugs.filter((b) => linked.includes(b.id) && b.status === '열림');
    if (open.length) { blocked.push(`${it.id}(${open.map((b) => b.id).join(', ')})`); continue; }
    // 연속 통과 세기: 같은 실행(같은 결과 파일)을 두 번 세지 않는다
    const [cnt, lastRun] = getField(it.rest, '연속').split('@');
    if (lastRun === runId) continue;
    const n = (Number(cnt) || 0) + 1;
    if (n < PASSES_NEEDED) {
      update(L, it, ' ', setField(it.rest, '연속', `${n}@${runId}`));
      once.push(it.id);
      continue;
    }
    const flaky = rs.some((r) => r.status === 'flaky') ? ', 재시도 후 통과 있음' : '';
    const r0 = rs[0];
    update(L, it, 'x', setField(setField(it.rest, '연속', null), '결과', `통과 (e2e ${r0.file} › ${r0.title.slice(0, 50)}, ${n}회 연속${flaky}, 배포 ${head.slice(0, 7)})`));
    passed.push(it.id);
  }
  writeList(L);
  if (passed.length || once.length) progress(`sync ${passed.length + once.length}`);
  const pending = L.items.filter((x) => x.mark === ' ' && x.sec !== HUMAN && (!only || x.sec === only) && /e2e/.test(getField(x.rest, '확인')) && !byId.has(x.id)).map((x) => x.id);
  say(`통과 기록: ${passed.length ? passed.join(', ') : '없음'}`);
  if (once.length) say(`1회 통과 (한 번 더 돌려야 통과): ${once.join(', ')}`);
  for (const { it, bad } of failed) {
    say(`실패 ${it.id} [${bad.map((b) => b.project).join(', ')}]${bad[0].step ? ` 단계 '${bad[0].step}'` : ''}: ${bad[0].err || bad[0].title}`);
    if (bad[0].shots?.length) say(`  화면: ${bad[0].shots.join(', ')}`);
  }
  if (blocked.length) say(`테스트는 통과했지만 열린 버그가 있어 보류: ${blocked.join(', ')} → fixed로 닫으면 다음 sync에서 통과`);
  if (pending.length) say(`e2e 확인인데 테스트가 아직 없음: ${pending.join(', ')}`);
  if (failed.length) say(`실패 ${failed.length}개: 먼저 '화면'(error-context.md, 캡처)으로 테스트가 맞는지 가른다. 앱 결함이면 qa.mjs fail로 기록하고 한꺼번에 고친다`);
  if (partial.length) say(`일부 단계만 돈 결과라 세지 않음: ${partial.join(', ')} → 시나리오 전체로 돌린다 (pnpm qa:e2e -- -g "QA-S0N")`);
  if (stuck.length) say(`연속 실패: ${stuck.join(', ')} → 이 세션에서 더 붙잡지 않는다. qa.mjs hold ID "시도한 것과 남은 의심"으로 넘기고 다른 시나리오로 (막힘 아님)`);
  mkdirSync(rel('test-results'), { recursive: true });
  writeFileSync(rel('test-results/qa-last-sync.txt'), `${new Date().toISOString().slice(0, 16)} 배포 ${head.slice(0, 7)}\n${lines.join('\n')}\n`);
}

function brief() {
  const cur = rel('docs/runs/current');
  if (existsSync(cur)) {
    const n = readFileSync(cur, 'utf8').trim();
    const st = rel(`docs/runs/phase-${n}/state.md`);
    if (existsSync(st)) {
      const md = readFileSync(st, 'utf8');
      const status = (md.match(/^status: (.*)$/m) || [])[1];
      const sec = (name) => (md.split(`## ${name}\n`)[1] || '').split('\n## ')[0].trim();
      const next = sec('작업').split('\n').find((l) => /^- \[( |~)\]/.test(l));
      console.log(`Phase ${n} ${status} | 다음 작업: ${next ? next.replace(/^- \[.\] /, '').split(' | ')[0] : '없음'}`);
      const doing = sec('지금 하던 일');
      if (doing && doing !== '- 없음') console.log(`하던 일: ${doing.replace(/\n/g, ' ').slice(0, 300)}`);
      const blocked = sec('막힌 것');
      if (blocked && blocked !== '- 없음') console.log(`막힌 것: ${blocked.replace(/\n/g, ' ')}`);
    }
  }
  show();
  const L = readList();
  const holds = L.items.filter((x) => x.mark === '~');
  if (holds.length) console.log(`보류: ${holds.map((x) => `${x.id} ${getField(x.rest, '결과').slice(0, 60)}`).join(' / ')}`);
  const left = L.items.filter((x) => x.sec !== HUMAN && (x.mark === ' ' || x.mark === '!'));
  if (!left.length && holds.some((x) => x.sec !== HUMAN)) console.log('남은 시나리오가 모두 보류: 사람 결정이 필요하다. state.mjs block "결정: 보류 목록 확인" 후 멈춘다');
  const last = rel('test-results/qa-last-sync.txt');
  if (existsSync(last)) console.log(`직전 sync ${readFileSync(last, 'utf8').trim().split('\n').slice(0, 12).join('\n  ')}`);
  const doc = rel('test-results/qa-doctor.json');
  if (existsSync(doc)) {
    const d = JSON.parse(readFileSync(doc, 'utf8'));
    const issues = d.results.filter((r) => !r.ok || r.msg.startsWith('주의'));
    console.log(`직전 진단 ${d.at.slice(0, 16)}: ${d.code === 0 ? '정상' : '문제 있음'}${issues.length ? ` (${issues.map((r) => r.msg).join(' / ')})` : ''}`);
  } else console.log('진단 기록 없음: pnpm qa:doctor');
  const unrec = unrecordedBugIds();
  if (unrec.length) console.log(`기록 안 된 버그 번호: ${unrec.join(', ')} → qa.mjs fail로 기록하고 본문에 커밋 표기를 적는다 (CI가 막음)`);
}

function measureSummary() {
  const p = rel('test-results/qa-measure.jsonl');
  if (!existsSync(p)) fail('잰 기록 없음: 시나리오에서 tests/qa/helpers/measure.ts의 timed/measure를 부르고 pnpm qa:e2e');
  const rows = readFileSync(p, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l));
  const limit = Number(process.env.QA_SCREEN_LIMIT_MS || 2500);
  const byLabel = new Map();
  for (const r of rows) {
    const k = `${r.label} [${r.project}]`;
    const v = byLabel.get(k) || { ms: [], overflow: false, path: r.path, shot: r.shot };
    if (r.ms != null) v.ms.push(r.ms);
    v.overflow ||= r.overflow;
    byLabel.set(k, v);
  }
  const med = (a) => { const b = [...a].sort((x, y) => x - y); return b[Math.floor((b.length - 1) / 2)]; };
  let bad = 0;
  for (const [k, v] of byLabel) {
    const m = v.ms.length ? med(v.ms) : null;
    if ((m != null && m > limit) || v.overflow) {
      bad++;
      console.log(`${k} ${v.path}: ${m != null && m > limit ? `느림 중앙값 ${m}ms(${v.ms.length}회) ` : ''}${v.overflow ? '가로 넘침 ' : ''}→ ${v.shot}`);
    }
  }
  console.log(`화면 ${byLabel.size}개 잼, 문제 ${bad}개 (기준 ${limit}ms, 가로 넘침 없음)`);
}

switch (cmd) {
  case undefined:
  case 'show': show(a); break;
  case 'pass': {
    if (!b) fail('증거가 필요합니다 (테스트 이름, 명령 결과 한 줄, 캡처 경로)');
    noPii(b);
    const L = readList(); const it = findItem(L, a);
    const { bugs } = readBugs();
    const linked = getField(it.rest, '버그').split(', ').filter(Boolean);
    const open = bugs.filter((x) => linked.includes(x.id) && x.status === '열림');
    if (open.length) fail(`${a}에 열린 버그가 있습니다: ${open.map((x) => x.id).join(', ')}. 고친 뒤 fixed로 닫고 다시 확인하세요.`);
    update(L, it, 'x', setField(it.rest, '결과', `통과 (${b})`)); writeList(L); progress(a);
    console.log(`ok: ${a} 통과`); break;
  }
  case 'fail': {
    if (!b) fail('증상 한 줄이 필요합니다');
    noPii(b);
    const level = c || '중간';
    if (!LEVELS.includes(level)) fail(`등급은 ${LEVELS.join(', ')} 중 하나`);
    const L = readList(); const it = findItem(L, a);
    const { md } = readBugs();
    // 파일 순서가 아니라 가장 큰 번호 다음 (기록 순서가 뒤섞여 있어도 겹치지 않게)
    const top = Math.max(0, ...[...md.matchAll(/^## BUG-(\d{3})\b/gm)].map((m) => Number(m[1])));
    const id = `BUG-${String(top + 1).padStart(3, '0')}`;
    writeFileSync(BUGS, `${md.trimEnd()}\n\n## ${id} ${level} 열림 | ${a}\n- 증상: ${b}\n- 재현: \n- 원인: \n- 수정: \n- 재발 방지 테스트: \n`);
    const linked = [getField(it.rest, '버그'), id].filter(Boolean).join(', ');
    update(L, it, '!', setField(setField(it.rest, '버그', linked), '결과', '실패')); writeList(L); progress(a);
    console.log(`ok: ${a} 실패 → ${id} (${level}). bugs.md의 재현, 원인을 채우고 재현 테스트부터 쓰세요.`); break;
  }
  case 'fixed': {
    if (!b || !c) fail('사용: fixed BUG-001 <커밋> "재발 방지 테스트 (파일과 테스트 이름)"');
    const { md, bugs } = readBugs();
    const bug = bugs.find((x) => x.id === a);
    if (!bug) fail(`${a} 없음`);
    const out = md.replace(new RegExp(`^## ${a} (높음|중간|낮음) (열림|보류) \\| `, 'm'), `## ${a} $1 고침 | `);
    const block = out.split(new RegExp(`(?=^## ${a} )`, 'm'));
    block[1] = block[1].replace(/^- 수정: .*$/m, `- 수정: ${b.slice(0, 7)}`).replace(/^- 재발 방지 테스트: .*$/m, `- 재발 방지 테스트: ${c}`);
    writeFileSync(BUGS, block.join(''));
    const L = readList(); const it = findItem(L, bug.item);
    if (it.mark === '!') update(L, it, ' ', setField(it.rest, '결과', `재확인 필요 (${a} 고침)`));
    writeList(L); progress(a);
    console.log(`ok: ${a} 고침. ${bug.item}을 다시 확인하세요 (미리보기 배포가 이 커밋을 반영한 뒤).`); break;
  }
  case 'hold': {
    if (!b) fail('보류 이유나 사람에게 물을 질문이 필요합니다');
    noPii(b);
    const L = readList(); const it = findItem(L, a);
    const { md, bugs } = readBugs();
    const linked = getField(it.rest, '버그').split(', ').filter(Boolean);
    let out = md;
    for (const bug of bugs.filter((x) => linked.includes(x.id) && x.status === '열림')) out = out.replace(`## ${bug.id} ${bug.level} 열림 |`, `## ${bug.id} ${bug.level} 보류 |`);
    if (out !== md) writeFileSync(BUGS, out);
    update(L, it, '~', setField(it.rest, '결과', `보류 (${b})`)); writeList(L); progress(a);
    console.log(`ok: ${a} 보류. 보고서와 answers.md 질문에 올리세요.`); break;
  }
  case 'add': {
    if (!/^[A-Z]$/.test(a || '') || !b || !b.includes('확인: ')) fail('사용: add A "내용 | 확인: 방법"');
    noPii(b);
    const L = readList();
    if (!L.sections.some((s) => s.key === a)) fail(`관점 ${a} 없음`);
    const its = L.items.filter((x) => x.sec === a);
    const no = Math.max(0, ...its.map((x) => Number(x.id.slice(4)))) + 1;
    const id = `QA-${a}${String(no).padStart(2, '0')}`;
    const at = its.length ? its.at(-1).line : L.lines.findIndex((l) => l.startsWith(`## ${a} `));
    L.lines.splice(at + 1, 0, `- [ ] ${id} ${b}`);
    writeList(L); progress(id);
    console.log(`ok: ${id} 추가`); break;
  }
  case 'sync': sync(a); break;
  case 'brief': brief(); break;
  case 'measure': measureSummary(); break;
  default: fail('사용: show [관점] | pass ID "증거" | fail ID "증상" [높음|중간|낮음] | fixed BUG-NNN 커밋 "테스트" | hold ID "이유" | add 관점 "내용 | 확인: 방법" | sync [관점] | brief | measure');
}
