#!/usr/bin/env node
// 점검 목록(docs/qa/checklist.md)과 버그 기록(docs/qa/bugs.md) 관리. 손으로 고치지 않고 이 스크립트로만 바꾼다.
// 사용:
//   show [관점]                      관점별 현황, 열린 버그, 다음 항목
//   pass QA-A01 "증거"               통과 (증거: 테스트 이름, 명령 결과 한 줄, 캡처 경로)
//   fail QA-A01 "증상" [높음|중간|낮음]  실패 → BUG-NNN 생성 (기본 중간)
//   fixed BUG-001 <커밋> "재발 방지 테스트"  고침 → 연결된 항목을 '재확인 필요'로 되돌림
//   hold QA-A01 "이유나 질문"         보류 (사람 결정이 필요하거나 한 세션에 못 고침)
//   add A "내용 | 확인: 방법"         관점에 새 항목 추가
// 바꿀 때마다 진행 중인 Phase의 세션 기록에 진척으로 남긴다 (state.mjs progress).
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { rel } from './lib.mjs';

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
    const { md, bugs } = readBugs();
    const id = `BUG-${String((bugs.at(-1)?.no || 0) + 1).padStart(3, '0')}`;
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
  default: fail('사용: show [관점] | pass ID "증거" | fail ID "증상" [높음|중간|낮음] | fixed BUG-NNN 커밋 "테스트" | hold ID "이유" | add 관점 "내용 | 확인: 방법"');
}
