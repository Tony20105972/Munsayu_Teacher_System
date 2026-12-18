import assert from 'node:assert/strict';
import { execSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { APP_PATHS } from '../agent/lib.mjs';

const SCRIPT = path.resolve('scripts/ci/vercel-ignore.sh');
const git = (cwd, cmd) => execSync(`git -c user.email=t@t -c user.name=t ${cmd}`, { cwd, encoding: 'utf8' }).trim();
const run = (cwd, prev) => spawnSync('bash', [SCRIPT], { cwd, env: { ...process.env, VERCEL_GIT_PREVIOUS_SHA: prev ?? '' } }).status;

test('vercel-ignore: 앱 경로 목록이 lib.mjs의 APP_PATHS와 같다', () => {
  const line = readFileSync(SCRIPT, 'utf8').split('\n').find((l) => l.startsWith('git diff --quiet'));
  assert.deepEqual(line.split(' -- ')[1].split(' && ')[0].trim().split(/\s+/), APP_PATHS);
});

test('vercel-ignore: 얕은 클론에 없는 오래된 SHA도 가져와 비교하고, 못 가져오면 빌드한다', () => {
  const origin = mkdtempSync(path.join(tmpdir(), 'vi-origin-'));
  git(origin, 'init -q -b main');
  mkdirSync(path.join(origin, 'src'));
  writeFileSync(path.join(origin, 'src/a.ts'), '1');
  git(origin, 'add -A'); git(origin, 'commit -qm app');
  const old = git(origin, 'rev-parse HEAD');
  for (let i = 0; i < 12; i++) { writeFileSync(path.join(origin, `note${i}.md`), String(i)); git(origin, 'add -A'); git(origin, `commit -qm doc${i}`); }
  const clone = mkdtempSync(path.join(tmpdir(), 'vi-clone-'));
  execSync(`git clone -q --depth=10 file://${origin} ${clone}`);
  assert.equal(spawnSync('git', ['cat-file', '-e', `${old}^{commit}`], { cwd: clone }).status !== 0, true, '얕은 클론에는 없어야 함');
  assert.equal(run(clone, old), 0, '문서만 바뀜 → 건너뜀 (예전엔 bad object로 실패)');
  assert.equal(run(clone, ''), 1, 'PREVIOUS_SHA 없음 → 빌드');
  assert.equal(run(clone, 'f'.repeat(40)), 1, '못 가져오는 SHA → 빌드');
  writeFileSync(path.join(origin, 'src/a.ts'), '2'); git(origin, 'add -A'); git(origin, 'commit -qm app2');
  git(clone, 'pull -q --depth=10');
  assert.equal(run(clone, old), 1, '앱 경로 바뀜 → 빌드');
});
