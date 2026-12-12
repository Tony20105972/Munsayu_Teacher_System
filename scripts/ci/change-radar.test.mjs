// node --test: 임시 git 저장소에서 위반, 주의 사례를 만들어 변경 감시를 돌린다
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execSync, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const radar = path.join(path.dirname(new URL(import.meta.url).pathname), 'change-radar.mjs');
const g = (d, c) => execSync(`git -c user.email=t@t -c user.name=t ${c}`, { cwd: d, stdio: 'ignore' });
const w = (d, f, s) => { mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); writeFileSync(path.join(d, f), s); };
function base() {
  const d = mkdtempSync(path.join(tmpdir(), 'radar-'));
  g(d, 'init -q -b main');
  w(d, 'prompts/feedback_v1.md', 'v1'); w(d, 'drizzle/0001_org.sql', 'create'); w(d, 'drizzle/down/0001_org.down.sql', 'drop');
  w(d, 'tests/guards/a.test.ts', 'x'); w(d, 'config/cosmo/banned-phrases.json', '{"comparison":["1등","반 평균"]}');
  w(d, 'config/cosmo/message-format.json', '{"a":"b"}'); w(d, 'package.json', '{"dependencies":{"zod":"1"}}'); w(d, '.env.example', 'A=1\n');
  g(d, 'add -A'); g(d, 'commit -qm base'); g(d, 'switch -qc feature');
  return d;
}
const run = (d) => { const r = spawnSync('node', [radar, '--base', 'main'], { cwd: d, encoding: 'utf8' }); return { code: r.status, out: r.stdout, json: JSON.parse(readFileSync(path.join(d, 'artifacts/radar.json'), 'utf8')) }; };
const commit = (d) => { g(d, 'add -A'); g(d, 'commit -qm change'); };

test('위반 없음: 앱 코드만', () => {
  const d = base(); w(d, 'src/server/x.ts', 'x'); commit(d);
  const r = run(d); assert.equal(r.code, 0); assert.equal(r.json.fails.length, 0); assert.equal(r.json.counts['앱 코드'], 1);
});
test('위반: 기존 프롬프트 수정, 마이그레이션 수정, down 없는 새 마이그레이션, 가드 삭제, .env 커밋, 문자 패키지', () => {
  const d = base();
  w(d, 'prompts/feedback_v1.md', 'changed'); w(d, 'drizzle/0001_org.sql', 'changed'); w(d, 'drizzle/0002_roster.sql', 'new');
  rmSync(path.join(d, 'tests/guards/a.test.ts')); w(d, '.env.local', 'SECRET=1'); w(d, 'package.json', '{"dependencies":{"zod":"1","solapi":"5"}}');
  commit(d);
  const r = run(d); assert.equal(r.code, 1); assert.equal(r.json.fails.length, 6, r.out);
});
test('주의와 알림: 문안, 금지 표현 삭제, 스키마만 변경, 새 의존성, 새 환경 변수, 새 프롬프트 버전', () => {
  const d = base();
  w(d, 'config/cosmo/message-format.json', '{"a":"c"}'); w(d, 'config/cosmo/banned-phrases.json', '{"comparison":["1등"]}');
  w(d, 'src/server/db/schema/org.ts', 'x'); w(d, 'package.json', '{"dependencies":{"zod":"1","exceljs":"4"}}');
  w(d, '.env.example', 'A=1\nB=2\n'); w(d, 'prompts/feedback_v2.md', 'v2');
  commit(d);
  const r = run(d); assert.equal(r.code, 0);
  const all = [...r.json.warns, ...r.json.infos].join('\n');
  for (const s of ['문안 구조', "'반 평균'", '마이그레이션이 없음', 'exceljs', '`B`', 'feedback_v2']) assert.ok(all.includes(s), `${s} 없음\n${all}`);
});
