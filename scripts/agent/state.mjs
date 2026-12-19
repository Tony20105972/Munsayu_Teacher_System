#!/usr/bin/env node
// Phase 실행 상태 파일 관리. 세션이 바뀌어도 이 파일로 이어받는다.
// 사용: init N | show | start I | done I HASH | progress "라벨" | note "글" | block "이유" | unblock | session-end "이유" | finish | stats
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { currentPhase, parsePhaseDoc, rel, sh, statePath } from './lib.mjs';

const [cmd, a, b] = process.argv.slice(2);
const now = () => new Date().toISOString().slice(0, 16).replace('T', ' ');
const COLS = 7; // 세션 | 시작 | 끝 | 끝난 이유 | 완료한 작업 | 커밋 | 끝 토큰
const readJson = (p) => { try { return JSON.parse(readFileSync(p, 'utf8')); } catch { return {}; } };
const budget = () => readJson(rel('.claude/budget.json'));

function parse(md, p) {
  const fmBlock = (md.match(/^---\n([\s\S]*?)\n---/) || [])[1] || '';
  const fm = Object.fromEntries([...fmBlock.matchAll(/^(\w+): (.*)$/gm)].map((m) => [m[1], m[2]]));
  const tasks = [...md.matchAll(/^- \[( |x|~)\] (\d+)\. (.*)$/gm)].map((m) => ({ mark: m[1], no: Number(m[2]), rest: m[3] }));
  const sec = (h) => ((md.split(new RegExp(`^## ${h}\\s*$`, 'm'))[1] || '').split(/^## /m)[0]).trim();
  const sessions = sec('세션 기록').split('\n').filter((l) => /^\| \d+/.test(l))
    .map((l) => { const c = l.replace(/^\||\|$/g, '').split('|').map((x) => x.trim()); while (c.length < COLS) c.push(''); return c; });
  return { p, fm, tasks, doing: sec('지금 하던 일'), blocked: sec('막힌 것'), sessions };
}

function load(n) {
  const p = statePath(n);
  if (!existsSync(p)) throw new Error(`상태 파일 없음: Phase ${n}. 'Phase ${n} 시작'부터`);
  return parse(readFileSync(p, 'utf8'), p);
}

function save(s) {
  const fm = Object.entries(s.fm).map(([k, v]) => `${k}: ${v}`).join('\n');
  const tasks = s.tasks.map((t) => `- [${t.mark}] ${t.no}. ${t.rest}`).join('\n');
  const rows = s.sessions.map((r) => `| ${r.join(' | ')} |`).join('\n');
  writeFileSync(s.p, `---\n${fm}\n---\n# Phase ${s.fm.phase} 실행 상태\n\n## 작업\n${tasks}\n\n## 지금 하던 일\n${s.doing || '- 없음'}\n\n## 막힌 것\n${s.blocked || '- 없음'}\n\n## 세션 기록\n| 세션 | 시작 | 끝 | 끝난 이유 | 완료한 작업 | 커밋 | 끝 토큰 |\n|---|---|---|---|---|---|---|\n${rows}\n`);
}

function ensureSession(s) {
  const last = s.sessions.at(-1);
  if (!last || last[2]) { // 닫혀 있으면 새 세션
    const no = (last ? Number(last[0]) : 0) + 1;
    s.sessions.push([String(no), now(), '', '', '', '', '']);
    s.fm.session = String(no);
    s.fm.sessionHead = sh('git rev-parse HEAD') || '-'; // 세션 동안의 커밋 수를 세는 기준
  }
}

// 세션이 남긴 커밋 수 (체크포인트 커밋 제외)
function sessionCommits(s) {
  const head = s.fm.sessionHead;
  if (!head || head === '-') return 0;
  return sh(`git log --format=%s ${head}..HEAD`).split('\n').filter((x) => x && !x.includes('체크포인트')).length;
}

function stats() {
  const dir = rel('docs/runs');
  const files = existsSync(dir) ? readdirSync(dir).filter((x) => /^phase-/.test(x)).map((x) => path.join(dir, x, 'state.md')).filter(existsSync) : [];
  const rows = files.flatMap((f) => parse(readFileSync(f, 'utf8'), f).sessions.map((r) => ({ phase: path.basename(path.dirname(f)), r })));
  const closed = rows.filter(({ r }) => r[2]);
  const minutes = closed.map(({ r }) => (Date.parse(`${r[2].replace(' ', 'T')}Z`) - Date.parse(`${r[1].replace(' ', 'T')}Z`)) / 60000).filter((x) => x >= 0);
  // 끝 토큰 칸: '187k' 또는 '55k→187k' (시작→끝). 끝 값과 시작 값을 따로 본다
  const kOf = (x) => Number(x) * 1000;
  const tokens = closed.map(({ r }) => kOf((String(r[6]).match(/(\d+)k$/) || [])[1])).filter((x) => x > 0);
  const starts = closed.map(({ r }) => kOf((String(r[6]).match(/^(\d+)k→/) || [])[1])).filter((x) => x > 0);
  const median = (xs) => { if (!xs.length) return '-'; const v = [...xs].sort((x, y) => x - y); return v[Math.floor(v.length / 2)]; };
  const reasons = {};
  for (const { r } of closed) reasons[r[3] || '(없음)'] = (reasons[r[3] || '(없음)'] || 0) + 1;
  const idle = closed.filter(({ r }) => !r[4] && (!r[5] || r[5] === '0')).length;
  const recent = closed.slice(-10);
  console.log(`세션 ${closed.length}개 (Phase ${new Set(rows.map((x) => x.phase)).size}개)`);
  console.log(`길이 중앙값 ${median(minutes)}분, 끝 토큰 중앙값 ${median(tokens) === '-' ? '-' : `${Math.round(median(tokens) / 1000)}k`} (기록 ${tokens.length}개)`);
  if (starts.length) console.log(`시작 토큰 중앙값 ${Math.round(median(starts) / 1000)}k (기록 ${starts.length}개, 100k 넘으면 이전 대화를 비우지 않은 것)`);
  console.log(`끝난 이유: ${Object.entries(reasons).map(([k, v]) => `${k} ${v}`).join(', ')}`);
  console.log(`진척 없는 세션: ${idle}개`);
  console.log(`최근 ${recent.length}개: ${recent.map(({ phase, r }) => `${phase.replace('phase-', 'P')}#${r[0]} ${r[3] || '-'}/${r[4] || '-'}/${r[6] || '-'}`).join('; ')}`);
}

if (cmd === 'stats') { stats(); process.exit(0); }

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
const addToSession = (label) => { ensureSession(s); const row = s.sessions.at(-1); row[4] = [row[4], label].filter(Boolean).join(', '); };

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
    addToSession(a);
    s.doing = '';
    break;
  }
  // 작업보다 작은 진척(점검 항목 하나 등)을 세션 기록에 남긴다. 막힘 판정에서 진척으로 친다
  case 'progress': if (!a) throw new Error('라벨 필요'); addToSession(a); break;
  case 'note': s.doing = `- ${a}`; break;
  case 'block':
    // 막힘 종류: 환경:(비밀값, 배포, DB. 사람이 고치면 qa:doctor 통과로 자동 해제) | 결정:(사람 판단. 점검 항목은 block 대신 qa.mjs hold) | 진척:(맴돎)
    if (!/^(환경|결정|진척):/.test(a || '')) console.error('알림: 막힘 이유 앞에 종류를 붙이세요 (환경: / 결정: / 진척:). 환경: 막힘은 진단이 통과하면 자동으로 풀립니다');
    s.fm.status = 'blocked'; s.blocked = `- ${a}`; break;
  case 'unblock': s.fm.status = 'running'; s.blocked = ''; break;
  case 'session-end': {
    ensureSession(s);
    const row = s.sessions.at(-1);
    if (!row[2]) {
      row[2] = now(); row[3] = a || '';
      row[5] = String(sessionCommits(s));
      const b = readJson(rel('.claude/.budget-state.json'));
      const k = (n) => `${Math.round(n / 1000)}k`;
      row[6] = b.lastTokens ? (b.startTokens ? `${k(b.startTokens)}→${k(b.lastTokens)}` : k(b.lastTokens)) : '';
    }
    // 여러 세션 연속 진척(완료한 작업, 점검 항목, 체크포인트 외 커밋)이 없으면 같은 자리를 맴도는 것: 막힘으로 두고 사람에게 알린다
    const k = budget().stallSessions || 3;
    const lastK = s.sessions.slice(-k);
    const idle = (r) => !String(r[4] || '').trim() && (!r[5] || r[5] === '0');
    if (s.fm.status === 'running' && lastK.length === k && lastK.every(idle)) {
      const cur = s.tasks.find((t) => t.mark !== 'x');
      s.fm.status = 'blocked';
      s.blocked = `- 진척: ${k}세션 연속 진척 없음${cur ? ` (작업 ${cur.no})` : ''}: 작업을 쪼개거나 읽는 양을 줄여야 함. 사람이 확인 후 \`state.mjs unblock\``;
    }
    break;
  }
  case 'finish': {
    if (doneCount() < s.tasks.length) { console.error(`미완료 작업 ${s.tasks.length - doneCount()}개`); process.exit(1); }
    s.fm.status = 'done'; const row = s.sessions.at(-1); if (row && !row[2]) { row[2] = now(); row[3] = 'Phase 완료'; row[5] = String(sessionCommits(s)); }
    break;
  }
  default: console.log('사용: init N | show | start I | done I HASH | progress "라벨" | note "글" | block "이유" | unblock | session-end "이유" | finish | stats'); process.exit(1);
}
if (cmd !== 'show') { s.fm.updated = now(); save(s); console.log(`ok: ${cmd} (완료 ${doneCount()}/${s.tasks.length}, 상태 ${s.fm.status})`); }
