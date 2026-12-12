#!/usr/bin/env node
// 변경 감시: 기준 브랜치와 비교해 바뀐 파일을 분류하고, 규칙 위반은 실패, 주의할 변화는 경고로 알린다.
// Claude 훅이 없는 환경(Codex, 사람)의 변경도 CI에서 같은 규칙으로 잡는다.
// 사용: node scripts/ci/change-radar.mjs [--base <ref>] [--ci]
import { appendFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';

const args = process.argv.slice(2);
const ci = args.includes('--ci');
const git = (c) => { try { return execSync(`git ${c}`, { stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 << 20 }).toString(); } catch { return ''; } };
const has = (ref) => Boolean(git(`rev-parse --verify --quiet ${ref}`).trim());
let base = args.includes('--base') ? args[args.indexOf('--base') + 1] : process.env.GITHUB_BASE_REF ? `origin/${process.env.GITHUB_BASE_REF}` : 'origin/main';
if (!has(base)) base = has('main') ? 'main' : 'HEAD~1';
let range = `${base}...HEAD`;
if (!git(`merge-base ${base} HEAD`).trim() || git(`rev-parse ${base}`).trim() === git('rev-parse HEAD').trim()) range = has('HEAD~1') ? 'HEAD~1..HEAD' : base;

const changes = git(`diff --name-status -M ${range}`).trim().split('\n').filter(Boolean).map((l) => {
  const [st, a, b] = l.split('\t'); return { st: st[0], path: b || a, from: b ? a : null };
});
const fails = [], warns = [], infos = [];
const showAt = (ref, f) => git(`show ${ref}:${f}`);
const baseRef = range.includes('...') ? base : range.split('..')[0];

const CATS = [
  ['학부모 문안', /^(config\/cosmo\/(message-format|banned-phrases)\.json|src\/app\/r\/|src\/components\/report\/)/],
  ['프롬프트', /^prompts\//], ['마이그레이션', /^drizzle\//], ['DB 스키마', /^src\/server\/db\/schema\//],
  ['가드 테스트', /^tests\/guards\//], ['하네스', /^(\.claude\/|AGENTS\.md|CLAUDE\.md|src\/.*\/(AGENTS|CLAUDE)\.md|scripts\/|docs\/agent\/)/],
  ['설계, 사양', /^docs\/(plan|spec|decisions|architecture)/], ['시안', /^docs\/design\/mockups\//],
  ['실행 상태, 보고서', /^docs\/(runs|reports|progress)/], ['의존성', /^(package\.json|pnpm-lock\.yaml)$/],
  ['환경 변수', /^\.env/], ['CI/CD', /^\.github\//], ['앱 코드', /^src\//], ['설정', /^config\//], ['문서', /^(docs\/|README\.md)/],
];
const counts = {};
for (const c of changes) { const cat = (CATS.find(([, re]) => re.test(c.path)) || ['기타'])[0]; counts[cat] = (counts[cat] || 0) + 1; }

for (const c of changes) {
  const p = c.path, from = c.from || p;
  if (/^prompts\/.+_v\d+\.md$/.test(from) && ['M', 'D', 'R'].includes(c.st)) fails.push(`기존 프롬프트 버전을 고치거나 지움: \`${from}\` (새 버전 파일을 만드세요)`);
  if (/^drizzle\/[^/]+\.sql$/.test(from) && ['M', 'D', 'R'].includes(c.st)) fails.push(`이미 만든 마이그레이션을 고치거나 지움: \`${from}\``);
  if (/^drizzle\/[^/]+\.sql$/.test(p) && c.st === 'A' && !existsSync(p.replace(/^drizzle\//, 'drizzle/down/').replace(/\.sql$/, '.down.sql'))) fails.push(`마이그레이션에 되돌리기 파일이 없음: \`${p}\` → \`drizzle/down/…\``);
  if (/^tests\/guards\/.+\.test\.ts$/.test(from) && c.st === 'D') fails.push(`가드 테스트를 지움: \`${from}\``);
  if (/(^|\/)\.env(\.(?!example$)[\w.-]+)?$/.test(p) && c.st !== 'D') fails.push(`비밀값 파일이 커밋됨: \`${p}\``);
  if (c.st !== 'D' && existsSync(p) && statSync(p).size > 5 * 1024 * 1024) warns.push(`5MB 넘는 파일: \`${p}\``);
  if (p === 'config/cosmo/message-format.json' && c.st === 'M') warns.push('학부모에게 나가는 문안 구조가 바뀜 (사용자 확인 필요)');
  if (/^tests\/guards\//.test(p) && c.st === 'M') warns.push(`가드 테스트가 바뀜: \`${p}\` (약화가 아닌지 확인)`);
  if (/^docs\/design\/mockups\//.test(p) && ['M', 'D'].includes(c.st)) warns.push(`시안 파일이 바뀜: \`${p}\` (사용자 승인 필요)`);
  if (/^\.claude\/(hooks\/|settings\.json)/.test(p)) warns.push(`하네스 보호 장치가 바뀜: \`${p}\``);
  if (/^prompts\/.+_v\d+\.md$/.test(p) && c.st === 'A') infos.push(`새 프롬프트 버전 \`${p}\`: eval 비교 결과가 보고서나 진행표에 있어야 함`);
}

// 금지 표현 삭제
if (changes.some((c) => c.path === 'config/cosmo/banned-phrases.json' && c.st === 'M')) {
  const words = (s) => { try { return Object.values(JSON.parse(s)).flat().filter((x) => typeof x === 'string'); } catch { return []; } };
  const removed = words(showAt(baseRef, 'config/cosmo/banned-phrases.json')).filter((w) => !words(readFileSync('config/cosmo/banned-phrases.json', 'utf8')).includes(w));
  if (removed.length) warns.push(`금지 표현이 빠짐: ${removed.map((w) => `'${w}'`).join(', ')}`);
}
// 스키마 변경인데 마이그레이션 없음
if (changes.some((c) => /^src\/server\/db\/schema\//.test(c.path)) && !changes.some((c) => /^drizzle\/[^/]+\.sql$/.test(c.path) && c.st === 'A')) warns.push('DB 스키마가 바뀌었는데 새 마이그레이션이 없음');
// 의존성 추가, 문자 발송 패키지
if (changes.some((c) => c.path === 'package.json') && existsSync('package.json')) {
  const deps = (s) => { try { const j = JSON.parse(s); return Object.keys({ ...j.dependencies, ...j.devDependencies }); } catch { return []; } };
  const before = deps(showAt(baseRef, 'package.json'));
  const added = deps(readFileSync('package.json', 'utf8')).filter((d) => !before.includes(d));
  if (added.length) infos.push(`새 의존성: ${added.map((d) => `\`${d}\``).join(', ')}`);
  const sms = added.filter((d) => /solapi|coolsms|aligo|twilio|nhncloud|alimtalk|bizm|@vonage/i.test(d));
  if (sms.length) fails.push(`문자 발송 패키지 추가 금지 (ADR 0002): ${sms.join(', ')}`);
}
// 환경 변수 키 추가
if (changes.some((c) => c.path === '.env.example')) {
  const keys = (s) => [...s.matchAll(/^([A-Z0-9_]+)=/gm)].map((m) => m[1]);
  const before = keys(showAt(baseRef, '.env.example'));
  const added = keys(readFileSync('.env.example', 'utf8')).filter((k) => !before.includes(k));
  if (added.length) infos.push(`새 환경 변수: ${added.map((k) => `\`${k}\``).join(', ')} (Vercel, GitHub 비밀값 설정 필요)`);
}
// 진행 상태
let progress = '';
if (existsSync('docs/runs/current')) {
  const n = readFileSync('docs/runs/current', 'utf8').trim();
  const sp = `docs/runs/phase-${n}/state.md`;
  if (existsSync(sp)) {
    const s = readFileSync(sp, 'utf8');
    const done = (s.match(/^- \[x\]/gm) || []).length, all = (s.match(/^- \[[ x~]\]/gm) || []).length;
    const next = (s.match(/^- \[[ ~]\] (\d+\. [^|]+)/m) || [])[1];
    progress = `Phase ${n} ${(s.match(/^status: (.*)$/m) || [])[1]}: 완료 ${done}/${all}${next ? `, 다음 ${next.trim()}` : ''}`;
  }
}

const md = [
  `### 변경 감시 (${range}, 파일 ${changes.length}개)`,
  progress && `- 진행: ${progress}`,
  `| 분류 | 파일 수 |\n|---|---|\n${Object.entries(counts).map(([k, v]) => `| ${k} | ${v} |`).join('\n') || '| 없음 | 0 |'}`,
  fails.length && `**❌ 규칙 위반 ${fails.length}건**\n${fails.map((x) => `- ${x}`).join('\n')}`,
  warns.length && `**⚠️ 주의 ${warns.length}건**\n${warns.map((x) => `- ${x}`).join('\n')}`,
  infos.length && `**ℹ️ 알림**\n${infos.map((x) => `- ${x}`).join('\n')}`,
  !fails.length && !warns.length && '규칙 위반, 주의 사항 없음',
].filter(Boolean).join('\n\n');

console.log(md);
mkdirSync('artifacts', { recursive: true });
writeFileSync('artifacts/radar.json', JSON.stringify({ range, files: changes.length, counts, fails, warns, infos, progress }, null, 1));
if (ci && process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${md}\n\n`);
process.exit(fails.length ? 1 : 0);
