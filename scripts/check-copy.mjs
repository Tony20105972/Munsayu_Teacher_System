#!/usr/bin/env node
// 학부모에게 보이는 문장 검사: 가운데점, 번역투, 비교, 보장, 내부 용어.
// 대상: config/cosmo/*.json의 문자열 값, src/app/r/**, src/components/report/**의 문자열과 JSX 텍스트.
// 한 줄을 예외로 두려면 그 줄에 `copy-ok: 이유`를 적는다.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const banned = JSON.parse(readFileSync(path.join(root, 'config/cosmo/banned-phrases.json'), 'utf8'));
const GROUPS = {
  middleDot: '가운데점',
  translationese: '번역투',
  comparison: '비교 표현',
  guarantee: '보장 표현',
  internalTerms: '내부 용어',
};

function walk(dir, exts) {
  const abs = path.join(root, dir);
  if (!existsSync(abs)) return [];
  return readdirSync(abs).flatMap((n) => {
    const p = path.join(dir, n);
    if (statSync(path.join(root, p)).isDirectory()) return walk(p, exts);
    return exts.some((e) => n.endsWith(e)) ? [p] : [];
  });
}

function check(text, groups) {
  const hits = [];
  for (const g of groups) for (const w of banned[g] ?? []) if (text.includes(w)) hits.push(`${GROUPS[g]} '${w}'`);
  return hits;
}

const problems = [];

// 1) config 문자열 값
for (const f of walk('config/cosmo', ['.json'])) {
  if (f.endsWith('banned-phrases.json')) continue;
  const json = JSON.parse(readFileSync(path.join(root, f), 'utf8'));
  const visit = (v, key) => {
    if (key === '$comment') return;
    if (typeof v === 'string') {
      const h = check(v, Object.keys(GROUPS));
      if (h.length) problems.push(`${f} (${key}): ${h.join(', ')}  →  ${v.slice(0, 60)}`);
    } else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) visit(x, k);
  };
  visit(json, '');
}

// 2) 리포트 화면 코드의 문자열과 JSX 텍스트
const UI_GROUPS = ['middleDot', 'translationese', 'comparison', 'guarantee'];
for (const f of [...walk('src/app/r', ['.tsx', '.ts']), ...walk('src/components/report', ['.tsx', '.ts'])]) {
  readFileSync(path.join(root, f), 'utf8').split('\n').forEach((line, i) => {
    if (/copy-ok:/.test(line) || /^\s*(\/\/|\*|import )/.test(line)) return;
    const texts = [
      ...[...line.matchAll(/(['"`])((?:(?!\1).)*[가-힣](?:(?!\1).)*)\1/g)].map((m) => m[2]),
      ...[...line.matchAll(/>([^<>{}]*[가-힣][^<>{}]*)</g)].map((m) => m[1]),
    ];
    for (const t of texts) {
      const h = check(t, UI_GROUPS);
      if (h.length) problems.push(`${f}:${i + 1}: ${h.join(', ')}  →  ${t.trim().slice(0, 60)}`);
    }
  });
}

if (problems.length) {
  console.error(`문안 검사 실패 ${problems.length}건\n` + problems.map((p) => `  - ${p}`).join('\n'));
  process.exit(1);
}
console.log('문안 검사 통과');
