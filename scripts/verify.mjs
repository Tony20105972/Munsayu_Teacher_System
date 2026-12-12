#!/usr/bin/env node
// pnpm verify (전체) / pnpm verify:fast (build, e2e 제외)
// 순서대로 돌리고 첫 실패에서 멈춘다. package.json에 없는 스크립트는 건너뛴다 (Phase 0 전).
import { existsSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const fast = process.argv.includes('--fast');
const pkg = existsSync('package.json') ? JSON.parse(readFileSync('package.json', 'utf8')) : { scripts: {} };
const steps = [
  ['typecheck', 'pnpm run typecheck'],
  ['lint', 'pnpm run lint'],
  ['test', 'pnpm run test'],
  ['test:guards', 'pnpm run test:guards'],
  ['check:copy', 'node scripts/check-copy.mjs'],
  ...(fast ? [] : [['build', 'pnpm run build'], ['test:e2e', 'pnpm run test:e2e']]),
];

const results = [];
for (const [name, cmd] of steps) {
  if (name !== 'check:copy' && !pkg.scripts?.[name]) { results.push([name, '건너뜀 (스크립트 없음)']); continue; }
  const t = Date.now();
  const r = spawnSync(cmd, { shell: true, stdio: 'inherit' });
  const sec = ((Date.now() - t) / 1000).toFixed(1);
  if (r.status !== 0) {
    results.push([name, `실패 (${sec}s)`]);
    console.log('\n' + results.map(([n, s]) => `${n.padEnd(12)} ${s}`).join('\n'));
    process.exit(r.status ?? 1);
  }
  results.push([name, `통과 (${sec}s)`]);
}
console.log('\n' + results.map(([n, s]) => `${n.padEnd(12)} ${s}`).join('\n'));
if (!pkg.scripts?.typecheck) console.log('\n※ package.json 스크립트가 아직 없습니다. docs/plan/phases.md Phase 0을 먼저 하세요.');
