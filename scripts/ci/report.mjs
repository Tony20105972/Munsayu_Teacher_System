#!/usr/bin/env node
// CI 마지막 단계: 모든 작업 결과를 한 장으로 모아 artifacts/ci-report.md (요약, PR 댓글, 실패 이슈에 쓰임)
import { existsSync, mkdirSync, readFileSync, writeFileSync, appendFileSync } from 'node:fs';

const needs = JSON.parse(process.env.NEEDS_JSON || '{}');
const read = (f) => (existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null);
const radar = read('artifacts/radar/radar.json') || read('artifacts/radar.json');
const verify = read('artifacts/verify/verify.json') || read('artifacts/verify.json');
const icon = { success: '✅', failure: '❌', skipped: '⏭️', cancelled: '⏹️' };
const NAMES = { radar: '변경 감시', harness: '하네스, 문서 점검', verify: '타입, 린트, 테스트, 가드, 문안', e2e: '빌드, e2e' };
const sha = (process.env.GITHUB_SHA || '').slice(0, 7);
const runUrl = process.env.GITHUB_SERVER_URL ? `${process.env.GITHUB_SERVER_URL}/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}` : '';
const allOk = Object.values(needs).every((j) => ['success', 'skipped'].includes(j.result));

const lines = [
  '<!-- cosmo-ci -->',
  `## ${allOk ? '✅ CI 통과' : '❌ CI 실패'} (${sha})`,
  radar?.progress ? `**진행:** ${radar.progress}` : '',
  '| 작업 | 결과 |\n|---|---|\n' + Object.entries(needs).map(([k, v]) => `| ${NAMES[k] || k} | ${icon[v.result] || v.result} |`).join('\n'),
  verify ? '| 검증 단계 | 결과 | 요약 |\n|---|---|---|\n' + verify.steps.map((s) => `| ${s.name} | ${s.status === 'pass' ? '✅' : s.status === 'fail' ? '❌' : '⏭️'} | ${s.summary || ''} |`).join('\n') : '',
  radar ? `**바뀐 파일 ${radar.files}개:** ${Object.entries(radar.counts).map(([k, v]) => `${k} ${v}`).join(', ') || '없음'}` : '',
  radar?.fails?.length ? `**❌ 규칙 위반**\n${radar.fails.map((x) => `- ${x}`).join('\n')}` : '',
  radar?.warns?.length ? `**⚠️ 주의**\n${radar.warns.map((x) => `- ${x}`).join('\n')}` : '',
  radar?.infos?.length ? `**ℹ️ 알림**\n${radar.infos.map((x) => `- ${x}`).join('\n')}` : '',
  runUrl ? `[실행 기록](${runUrl})` : '',
].filter(Boolean).join('\n\n');

mkdirSync('artifacts', { recursive: true });
writeFileSync('artifacts/ci-report.md', lines + '\n');
writeFileSync('artifacts/ci-ok', allOk ? 'true' : 'false');
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.replace('<!-- cosmo-ci -->\n\n', '') + '\n');
console.log(lines);
