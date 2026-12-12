#!/usr/bin/env node
// 보고서용 사실 모으기 → docs/reports/phase-N.facts.md (에이전트는 이 파일을 보고 보고서를 쓴다)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parsePhaseDoc, rel, sh, statePath } from './lib.mjs';

const n = process.argv[2];
const doc = parsePhaseDoc(n);
if (!doc) { console.error('설계 문서 없음'); process.exit(1); }
const base = sh('git rev-parse --verify --quiet origin/main') ? 'origin/main' : 'main';
const commits = sh(`git log --oneline ${base}..HEAD`).split('\n').filter(Boolean);
const files = sh(`git diff --name-status ${base}...HEAD`).split('\n').filter(Boolean);
const byDir = {};
for (const l of files) { const f = l.split('\t').at(-1); const d = f.split('/').slice(0, 2).join('/'); byDir[d] = (byDir[d] || 0) + 1; }
const migrations = files.filter((l) => /\tdrizzle\/[^/]+\.sql$/.test(l)).map((l) => l.split('\t').at(-1));
const verify = existsSync(rel('artifacts/verify.json')) ? JSON.parse(readFileSync(rel('artifacts/verify.json'), 'utf8')) : null;
const state = existsSync(statePath(n)) ? readFileSync(statePath(n), 'utf8') : '';
const sessions = (state.split(/^## 세션 기록\s*$/m)[1] || '').trim();
const answers = existsSync(rel(`docs/runs/phase-${n}/answers.md`)) ? readFileSync(rel(`docs/runs/phase-${n}/answers.md`), 'utf8').trim() : '없음';
const started = (state.match(/^started: (.*)$/m) || [])[1] || '';

const md = `# Phase ${n} 사실 모음 (자동 생성, ${new Date().toISOString().slice(0, 10)})

- 설계: ${doc.path}
- 브랜치: ${doc.branch} | 기준: ${base} | 시작: ${started}
- 커밋 ${commits.length}개, 바뀐 파일 ${files.length}개

## 커밋
${commits.map((c) => `- ${c}`).join('\n') || '- 없음'}

## 바뀐 파일 (폴더별)
| 폴더 | 파일 수 |
|---|---|
${Object.entries(byDir).sort().map(([d, c]) => `| ${d} | ${c} |`).join('\n')}

## 마이그레이션
${migrations.map((m) => `- ${m}${existsSync(rel(m.replace('drizzle/', 'drizzle/down/').replace(/\.sql$/, '.down.sql'))) ? ' (down 있음)' : ' (**down 없음**)'}`).join('\n') || '- 없음'}

## 마지막 verify
${verify ? verify.steps.map((s) => `- ${s.name}: ${s.status}${s.summary ? ` (${s.summary})` : ''}`).join('\n') : '- artifacts/verify.json 없음 (pnpm verify 먼저)'}

## 완료 기준 (설계 문서에서, 결과는 에이전트가 채움)
${(readFileSync(rel(doc.path), 'utf8').split(/^## 완료 기준\s*$/m)[1] || '').split(/^## /m)[0].trim()}

## 세션 기록
${sessions || '없음'}

## 멈춤 항목 답
${answers}
`;
mkdirSync(rel('docs/reports'), { recursive: true });
writeFileSync(rel(`docs/reports/phase-${n}.facts.md`), md);
console.log(`docs/reports/phase-${n}.facts.md (커밋 ${commits.length}, 파일 ${files.length}, 마이그레이션 ${migrations.length})`);
