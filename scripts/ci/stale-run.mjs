#!/usr/bin/env node
// 진행 중인 Phase 실행이 48시간 넘게 커밋이 없으면 경고 (야간 점검)
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';

const out = (m, code = 0) => { console.log(m); if (process.argv.includes('--ci') && process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Phase 실행\n${m}\n`); process.exit(code); };
if (!existsSync('docs/runs/current')) out('- 진행 중인 Phase 없음');
const n = readFileSync('docs/runs/current', 'utf8').trim();
const sp = `docs/runs/phase-${n}/state.md`;
if (!existsSync(sp)) out(`- Phase ${n} 상태 파일 없음`);
const s = readFileSync(sp, 'utf8');
const status = (s.match(/^status: (.*)$/m) || [])[1];
const branch = (s.match(/^branch: (.*)$/m) || [])[1];
if (status === 'done') out(`- Phase ${n} 완료`);
let last = 0;
try { last = Number(execSync(`git log -1 --format=%ct origin/${branch}`, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()); } catch { /* 브랜치 없음 */ }
const hours = last ? Math.round((Date.now() / 1000 - last) / 3600) : null;
if (status === 'blocked') out(`- ⚠️ Phase ${n} 막힘 (${branch}). 상태 파일의 '막힌 것' 확인`, 1);
if (hours !== null && hours > 48) out(`- ⚠️ Phase ${n} 실행이 ${hours}시간째 커밋 없음 (${branch})`, 1);
out(`- Phase ${n} ${status}, 마지막 커밋 ${hours ?? '?'}시간 전`);
