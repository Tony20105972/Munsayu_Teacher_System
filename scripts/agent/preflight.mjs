#!/usr/bin/env node
// Phase 시작 전 점검. 출력은 짧은 JSON (에이전트 컨텍스트 절약)
import { existsSync, readFileSync } from 'node:fs';
import { parsePhaseDoc, previousPhase, rel, sh, statePath } from './lib.mjs';

const n = Number(process.argv[2]);
const out = { phase: n, ok: true, problems: [] };
const doc = Number.isFinite(n) && n >= 0 ? parsePhaseDoc(n) : null;
if (!doc) { console.log(JSON.stringify({ phase: n, ok: false, problems: ['Phase 번호가 없거나 설계 문서가 없음'] })); process.exit(1); }

out.title = doc.title; out.doc = doc.path; out.branch = doc.branch; out.tasks = doc.tasks.length;
if (sh('git status --porcelain')) out.problems.push('작업 트리에 커밋 안 된 변경이 있음');
const p = previousPhase(n);
if (p !== null) {
  const prev = statePath(p);
  const prevDone = existsSync(rel(`docs/reports/phase-${p}.md`)) || (existsSync(prev) && /^status: done$/m.test(readFileSync(prev, 'utf8')));
  if (!prevDone) out.problems.push(`Phase ${p}이 끝나지 않음 (보고서 없음)`);
  if (!existsSync(rel('package.json'))) out.problems.push('package.json 없음 (Phase 0 먼저)');
}
out.resume = existsSync(statePath(n));
out.branchExists = Boolean(sh(`git rev-parse --verify --quiet ${doc.branch}`)) || Boolean(sh(`git ls-remote --heads origin ${doc.branch}`));
const answers = rel(`docs/runs/phase-${n}/answers.md`);
const answered = existsSync(answers) ? readFileSync(answers, 'utf8') : '';
out.stops = doc.decisions.filter((d) => d.stop).map((d) => ({ item: d.item, answered: answered.includes(d.item.split(' ')[0]) }));
out.unansweredStops = out.stops.filter((s) => !s.answered).length;
out.ok = out.problems.length === 0;
console.log(JSON.stringify(out, null, 1));
process.exit(out.ok ? 0 : 1);
