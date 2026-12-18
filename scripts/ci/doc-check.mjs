#!/usr/bin/env node
// 문서 점검: 문서 속 경로가 실제로 있는지, Phase 설계 문서가 실행 스크립트가 읽을 수 있는 모양인지, CLAUDE.md의 스킬이 있는지
import { appendFileSync, existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { parsePhaseDoc, qaTestViolations, unrecordedBugIds } from '../agent/lib.mjs';

const problems = [];
const walk = (d) => readdirSync(d).flatMap((n) => { const p = path.join(d, n); return statSync(p).isDirectory() ? (n === 'node_modules' || n.startsWith('.git') ? [] : walk(p)) : n.endsWith('.md') ? [p] : []; });
const mdFiles = [...walk('docs'), ...walk('.claude'), 'AGENTS.md', 'CLAUDE.md', 'README.md'].filter((f) => existsSync(f) && !f.includes('mockups'));
const PREFIX = /^(docs|\.claude|config|scripts|tests\/guards|prompts\/README|fixtures|eval\/cases|eval\/README|src\/styles|\.github)\//;
for (const f of mdFiles) {
  if (/^docs\/(reports|runs)\/|^docs\/plan\/phases\//.test(f)) continue; // 설계 문서는 앞으로 만들 파일을 가리킨다
  for (const [, ref] of readFileSync(f, 'utf8').matchAll(/`([^`\s]+)`/g)) {
    const p = ref.replace(/[:,)]+$/, '');
    if (!PREFIX.test(p) || /[*<>{}]|phase-N|_vN|NNNN|^docs\/runs\/phase-\d/.test(p)) continue;
    if (!existsSync(p.replace(/\/$/, ''))) problems.push(`${f}: 없는 경로 \`${p}\``);
  }
}
const phaseFiles = existsSync('docs/plan/phases') ? readdirSync('docs/plan/phases').filter((x) => /^phase-\d+(\.\d+)?-.*\.md$/.test(x)) : [];
for (const f of phaseFiles) {
  const n = Number(f.match(/^phase-(\d+(?:\.\d+)?)-/)[1]);
  const d = parsePhaseDoc(n);
  if (!d.tasks.length) problems.push(`${f}: '작업 순서' 표를 읽지 못함`);
  if (d.tasks.some((t, i) => t.no !== i + 1)) problems.push(`${f}: 작업 번호가 1부터 이어지지 않음`);
  if (!/^## 완료 기준/m.test(readFileSync(path.join('docs/plan/phases', f), 'utf8'))) problems.push(`${f}: '완료 기준' 절 없음`);
}
for (const [, s] of readFileSync('CLAUDE.md', 'utf8').matchAll(/\| `\/([\w-]+)`/g)) if (!existsSync(`.claude/skills/${s}/SKILL.md`)) problems.push(`CLAUDE.md: 스킬 /${s} 없음`);

// 점검 기록: 커밋에 적은 버그 번호는 docs/qa/bugs.md에 있어야 한다 (qa.mjs fail로 기록). 점검 테스트에 고정 대기 금지
for (const id of unrecordedBugIds()) problems.push(`커밋에 ${id}가 있는데 docs/qa/bugs.md에 기록이 없음: qa.mjs fail로 기록하고 본문에 이 번호를 적을 것`);
problems.push(...qaTestViolations());

const md = `### 문서 점검\n${problems.length ? problems.map((p) => `- ❌ ${p}`).join('\n') : `- ✅ 경로, Phase 설계 ${phaseFiles.length}개, 스킬 목록 모두 정상`}\n`;
console.log(md);
if (process.argv.includes('--ci') && process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${md}\n`);
process.exit(problems.length ? 1 : 0);
