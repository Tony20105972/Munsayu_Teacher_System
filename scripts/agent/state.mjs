#!/usr/bin/env node
// Phase 실행 상태 파일 관리. 세션이 바뀌어도 이 파일로 이어받는다.
// 사용: init N | show | start I | done I HASH | note "글" | block "이유" | session-end "이유" | finish
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { currentPhase, parsePhaseDoc, rel, statePath } from './lib.mjs';

const [cmd, a, b] = process.argv.slice(2);
const now = () => new Date().toISOString().slice(0, 16).replace('T', ' ');

function load(n) {
  const p = statePath(n);
  if (!existsSync(p)) throw new Error(`상태 파일 없음: Phase ${n}. 'Phase ${n} 시작'부터`);
  const md = readFileSync(p, 'utf8');
  const fm = Object.fromEntries([...md.matchAll(/^(\w+): (.*)$/gm)].slice(0, 7).map((m) => [m[1], m[2]]));
  const tasks = [...md.matchAll(/^- \[( |x|~)\] (\d+)\. (.*)$/gm)].map((m) => ({ mark: m[1], no: Number(m[2]), rest: m[3] }));
  const sec = (h) => ((md.split(new RegExp(`^## ${h}\\s*$`, 'm'))[1] || '').split(/^## /m)[0]).trim();
  const sessions = sec('세션 기록').split('\n').filter((l) => /^\| \d+/.test(l)).map((l) => l.replace(/^\||\|$/g, '').split('|').map((c) => c.trim()));
  return { p, fm, tasks, doing: sec('지금 하던 일'), blocked: sec('막힌 것'), sessions };
}

function save(s) {
  const fm = Object.entries(s.fm).map(([k, v]) => `${k}: ${v}`).join('\n');
  const tasks = s.tasks.map((t) => `- [${t.mark}] ${t.no}. ${t.rest}`).join('\n');
  const rows = s.sessions.map((r) => `| ${r.join(' | ')} |`).join('\n');
  writeFileSync(s.p, `---\n${fm}\n---\n# Phase ${s.fm.phase} 실행 상태\n\n## 작업\n${tasks}\n\n## 지금 하던 일\n${s.doing || '- 없음'}\n\n## 막힌 것\n${s.blocked || '- 없음'}\n\n## 세션 기록\n| 세션 | 시작 | 끝 | 끝난 이유 | 완료한 작업 |\n|---|---|---|---|---|\n${rows}\n`);
}

function ensureSession(s) {
  const last = s.sessions.at(-1);
  if (!last || last[2]) { // 닫혀 있으면 새 세션
    const no = (last ? Number(last[0]) : 0) + 1;
    s.sessions.push([String(no), now(), '', '', '']);
    s.fm.session = String(no);
  }
}

const n = cmd === 'init' ? a : currentPhase();
if (!n) { console.log('진행 중인 Phase 없음. "Phase N 시작"'); process.exit(1); }

if (cmd === 'init') {
  const doc = parsePhaseDoc(n);
  if (!doc) { console.error('설계 문서 없음'); process.exit(1); }
  if (existsSync(statePath(n))) { console.log('이미 있음 → 이어서'); process.exit(0); }
  mkdirSync(path.dirname(statePath(n)), { recursive: true });
  writeFileSync(rel('docs/runs/current'), `${n}\n`);
  save({ p: statePath(n), fm: { phase: n, status: 'running', branch: doc.branch, doc: doc.path, session: '0', started: now(), updated: now() },
    tasks: doc.tasks.map((t) => ({ mark: ' ', no: t.no, rest: `${t.title} | 확인: ${t.check}` })), doing: '', blocked: '', sessions: [] });
  const s = load(n); ensureSession(s); save(s);
  console.log(`Phase ${n} 상태 파일 생성: 작업 ${doc.tasks.length}개`);
  process.exit(0);
}

const s = load(n);
const task = (i) => { const t = s.tasks.find((x) => x.no === Number(i)); if (!t) throw new Error(`작업 ${i} 없음`); return t; };
const doneCount = () => s.tasks.filter((t) => t.mark === 'x').length;

switch (cmd) {
  case 'show': {
    if (s.fm.status === 'running') ensureSession(s), save(s);
    const next = s.tasks.find((t) => t.mark !== 'x');
    console.log(`Phase ${s.fm.phase} (${s.fm.branch}) ${s.fm.status}, 세션 ${s.fm.session}, 완료 ${doneCount()}/${s.tasks.length}`);
    console.log(`설계: ${s.fm.doc}`);
    if (next) console.log(`${next.mark === '~' ? '진행 중' : '다음'}: ${next.no}. ${next.rest}`);
    if (s.doing && s.doing !== '- 없음') console.log(`지금 하던 일: ${s.doing.replace(/\n/g, ' ')}`);
    if (s.blocked && s.blocked !== '- 없음') console.log(`막힌 것: ${s.blocked.replace(/\n/g, ' ')}`);
    break;
  }
  case 'start': ensureSession(s); task(a).mark = '~'; break;
  case 'done': {
    const t = task(a); t.mark = 'x';
    t.rest = t.rest.replace(/ \| 커밋: \S+$/, '') + (b ? ` | 커밋: ${b.slice(0, 7)}` : '');
    const row = s.sessions.at(-1); if (row) row[4] = [row[4], a].filter(Boolean).join(', ');
    s.doing = '';
    break;
  }
  case 'note': s.doing = `- ${a}`; break;
  case 'block': s.fm.status = 'blocked'; s.blocked = `- ${a}`; break;
  case 'unblock': s.fm.status = 'running'; s.blocked = ''; break;
  case 'session-end': {
    const row = s.sessions.at(-1); if (row && !row[2]) { row[2] = now(); row[3] = a || ''; }
    // 두 세션 연속 완료한 작업이 없으면 같은 자리를 맴도는 것: 막힘으로 두고 사람에게 알린다 (loop.sh도 멈춘다)
    const last2 = s.sessions.slice(-2);
    if (s.fm.status === 'running' && last2.length === 2 && last2.every((r) => !String(r[4] || '').trim())) {
      const cur = s.tasks.find((t) => t.mark !== 'x');
      s.fm.status = 'blocked';
      s.blocked = `- 두 세션 연속 완료한 작업 없음${cur ? ` (작업 ${cur.no})` : ''}: 작업을 쪼개거나 읽는 양을 줄여야 함. 사람이 확인 후 \`state.mjs unblock\``;
    }
    break;
  }
  case 'finish': {
    if (doneCount() < s.tasks.length) { console.error(`미완료 작업 ${s.tasks.length - doneCount()}개`); process.exit(1); }
    s.fm.status = 'done'; const row = s.sessions.at(-1); if (row && !row[2]) { row[2] = now(); row[3] = 'Phase 완료'; }
    break;
  }
  default: console.log('사용: init N | show | start I | done I HASH | note "글" | block "이유" | unblock | session-end "이유" | finish'); process.exit(1);
}
if (cmd !== 'show') { s.fm.updated = now(); save(s); console.log(`ok: ${cmd} (완료 ${doneCount()}/${s.tasks.length}, 상태 ${s.fm.status})`); }

// 세션당 작업 수 한도: 토큰 한도와 별개로 몇 작업마다 세션을 끊어 한 세션이 너무 커지지 않게 한다
if (cmd === 'done' && doneCount() < s.tasks.length) {
  const budget = rel('.claude/budget.json');
  const limit = (existsSync(budget) && JSON.parse(readFileSync(budget, 'utf8')).tasksPerSession) || 3;
  const inSession = String(s.sessions.at(-1)?.[4] || '').split(',').filter((x) => x.trim()).length;
  if (inSession >= limit) console.log(`세션 작업 한도(${limit}개) 도달: 다음 작업을 시작하지 말고 /checkpoint (끝난 이유 "작업 수") 후 세션을 끝내세요. 새 세션에서 "이어서".`);
}
