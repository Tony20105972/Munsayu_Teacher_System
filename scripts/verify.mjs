#!/usr/bin/env node
// pnpm verify (전체) / pnpm verify:fast (build, e2e 제외)
// 기본은 간결 모드: 성공한 단계는 한 줄, 실패한 단계는 출력 마지막 80줄만 (에이전트 컨텍스트 절약)
//   --verbose  출력을 그대로 보여 줌
//   --ci       GitHub 요약($GITHUB_STEP_SUMMARY)에 표를 쓰고, 실패해도 모든 단계를 돌림
// 결과는 항상 artifacts/verify.json (보고서와 CI가 읽음)
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const args = process.argv.slice(2);
const fast = args.includes('--fast');
const verbose = args.includes('--verbose');
const ci = args.includes('--ci');
const pkg = existsSync('package.json') ? JSON.parse(readFileSync('package.json', 'utf8')) : { scripts: {} };
const steps = [
  ['typecheck', 'pnpm run typecheck'],
  ['lint', 'pnpm run lint'],
  ['test', 'pnpm run test'],
  ['test:guards', 'pnpm run test:guards'],
  ['check:copy', 'node scripts/check-copy.mjs'],
  ...(fast ? [] : [['build', 'pnpm run build'], ['test:e2e', 'pnpm run test:e2e']]),
];

// 테스트 출력에서 통과 수만 뽑는다 (vitest, playwright)
function summarize(out) {
  const v = out.match(/Tests\s+(.+?)\s*\(\d+\)/);
  if (v) return v[1].replace(/\s+/g, ' ');
  const p = out.match(/(\d+) passed/);
  return p ? `${p[1]} passed` : '';
}

const results = [];
let failed = false;
for (const [name, cmd] of steps) {
  if (name !== 'check:copy' && !pkg.scripts?.[name]) { results.push({ name, status: 'skip', sec: 0, summary: '스크립트 없음' }); continue; }
  if (failed && !ci) { results.push({ name, status: 'skip', sec: 0, summary: '앞 단계 실패' }); continue; }
  const t = Date.now();
  const r = spawnSync(cmd, { shell: true, encoding: 'utf8', stdio: verbose ? 'inherit' : 'pipe', maxBuffer: 64 * 1024 * 1024 });
  const out = `${r.stdout || ''}${r.stderr || ''}`;
  const sec = Number(((Date.now() - t) / 1000).toFixed(1));
  const ok = r.status === 0;
  results.push({ name, status: ok ? 'pass' : 'fail', sec, summary: summarize(out) });
  if (ok) {
    if (!verbose) console.log(`✓ ${name} (${sec}s)${results.at(-1).summary ? ` ${results.at(-1).summary}` : ''}`);
  } else {
    failed = true;
    console.log(`✗ ${name} (${sec}s)`);
    if (!verbose) console.log(out.split('\n').slice(-80).join('\n'));
  }
}
for (const r of results.filter((x) => x.status === 'skip')) console.log(`- ${r.name}: 건너뜀 (${r.summary})`);
if (!pkg.scripts?.typecheck) console.log('※ package.json 스크립트가 아직 없습니다. Phase 0을 먼저 하세요.');

mkdirSync('artifacts', { recursive: true });
writeFileSync('artifacts/verify.json', JSON.stringify({ at: new Date().toISOString(), fast, steps: results }, null, 1));
if (ci && process.env.GITHUB_STEP_SUMMARY) {
  const icon = { pass: '✅', fail: '❌', skip: '⏭️' };
  appendFileSync(process.env.GITHUB_STEP_SUMMARY,
    `### 검증 (${fast ? 'verify:fast' : 'verify'})\n| 단계 | 결과 | 시간 | 요약 |\n|---|---|---|---|\n` +
    results.map((r) => `| ${r.name} | ${icon[r.status]} | ${r.sec}s | ${r.summary} |`).join('\n') + '\n\n');
}
process.exit(failed ? 1 : 0);
