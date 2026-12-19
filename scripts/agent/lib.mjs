// 에이전트 실행 스크립트 공용 함수 (Node 내장 모듈만)
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import path from 'node:path';

export const ROOT = process.env.COSMO_ROOT || path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
export const rel = (...p) => path.join(ROOT, ...p);
export const sh = (cmd) => { try { return execSync(cmd, { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return ''; } };

// 배포 결과를 바꾸는 경로. 여기 밖(docs, tests, scripts 등)만 바뀐 커밋은 미리보기를 다시 빌드하지 않고,
// 점검도 같은 배포로 본다. vercel.json의 ignoreCommand에도 같은 목록이 있다 (둘을 함께 고칠 것)
export const APP_PATHS = ['src', 'config', 'public', 'drizzle', 'next.config.ts', 'package.json', 'pnpm-lock.yaml', 'vercel.json', 'tsconfig.json'];

/** 두 커밋 사이에 앱 코드 변경이 없으면 true (커밋을 모르면 false) */
export function sameApp(a, b) {
  if (!a || !b) return false;
  if (a === b) return true;
  try { execSync(`git diff --quiet ${a} ${b} -- ${APP_PATHS.join(' ')}`, { cwd: ROOT, stdio: 'ignore' }); return true; } catch { return false; }
}

/** 설계 문서가 있는 Phase 번호들 (오름차순). 5.5처럼 사이에 끼운 Phase도 있다 */
export function phaseNumbers() {
  const dir = rel('docs/plan/phases');
  if (!existsSync(dir)) return [];
  return readdirSync(dir).map((x) => x.match(/^phase-(\d+(?:\.\d+)?)-.*\.md$/)?.[1]).filter(Boolean).map(Number).sort((a, b) => a - b);
}

/** 바로 앞 Phase 번호 (없으면 null). 5.5 앞은 5, 6 앞은 5.5 */
export const previousPhase = (n) => phaseNumbers().filter((x) => x < Number(n)).at(-1) ?? null;

export function phaseDocPath(n) {
  const dir = rel('docs/plan/phases');
  const f = existsSync(dir) && readdirSync(dir).find((x) => x.startsWith(`phase-${n}-`) && x.endsWith('.md'));
  return f ? path.join(dir, f) : null;
}

/** 마크다운 절('## 제목')의 표 행을 [셀...] 배열로 */
export function sectionTable(md, heading) {
  const start = md.search(new RegExp(`^##\\s+${heading}\\s*$`, 'm'));
  if (start < 0) return [];
  const rest = md.slice(start).split('\n').slice(1);
  const end = rest.findIndex((l) => /^##\s/.test(l));
  return (end < 0 ? rest : rest.slice(0, end))
    .filter((l) => /^\|/.test(l) && !/^\|\s*-/.test(l))
    .map((l) => l.replace(/^\||\|$/g, '').split('|').map((c) => c.trim()))
    .slice(1); // 머리 행 제외
}

export function parsePhaseDoc(n) {
  const p = phaseDocPath(n);
  if (!p) return null;
  const md = readFileSync(p, 'utf8');
  const slug = path.basename(p, '.md').replace(/^phase-\d+(?:\.\d+)?-/, '');
  const tasks = sectionTable(md, '작업 순서').map(([no, title, check]) => ({ no: Number(no), title, check }));
  const decisions = sectionTable(md, '정할 것').map(([item, def, mark]) => ({ item, def, stop: /멈춤/.test(mark || '') }));
  const title = (md.match(/^#\s+(.+)$/m) || [])[1] || `Phase ${n}`;
  return { path: path.relative(ROOT, p), slug, branch: `phase-${n}/${slug}`, title, tasks, decisions };
}

export const statePath = (n) => rel(`docs/runs/phase-${n}/state.md`);
export const currentPhase = () => {
  const f = rel('docs/runs/current');
  return existsSync(f) ? readFileSync(f, 'utf8').trim() : null;
};

/** 커밋 메시지에 나온 버그 번호(BUG-001, BUG-S01-001 등) 가운데 docs/qa/bugs.md에 없는 것.
 * 버그는 qa.mjs fail로 기록하고 그 번호를 커밋에 쓴다. 기록 없이 고치면 재발 방지 테스트 요구가 빠진다 */
export function unrecordedBugIds(limit = 300) {
  const bugs = rel('docs/qa/bugs.md');
  if (!existsSync(bugs)) return [];
  const md = readFileSync(bugs, 'utf8');
  const ids = new Set(sh(`git log -${limit} --format=%B`).match(/\bBUG-[A-Z0-9]+(?:-[A-Z0-9]+)*/g) || []);
  return [...ids].filter((id) => /\d$/.test(id) && !md.includes(id));
}

/** 점검 테스트(tests/qa, 레거시 제외)에서 금지한 것: 고정 대기 waitForTimeout. 도우미의 재시도 간격(helpers/)은 예외 */
export function qaTestViolations() {
  const dir = rel('tests/qa');
  if (!existsSync(dir)) return [];
  const out = [];
  for (const f of readdirSync(dir, { recursive: true })) {
    const p = String(f);
    if (!/\.spec\.ts$/.test(p) || /^(legacy|helpers)\//.test(p)) continue;
    readFileSync(path.join(dir, p), 'utf8').split('\n').forEach((l, i) => {
      if (/\bwaitForTimeout\s*\(/.test(l) && !/^\s*\/\//.test(l)) out.push(`tests/qa/${p}:${i + 1} waitForTimeout 금지 (expect 자동 대기나 hydrated() 사용)`);
    });
  }
  return out;
}
