#!/usr/bin/env node
// PreToolUse 훅: 고치면 안 되는 파일과 위험한 명령을 막는다.
// deny: .env*(예시 제외), 기존 프롬프트 버전, 적용된 마이그레이션, 기존 시안 파일, 비밀값 읽는 명령, 강제 푸시
// ask: 학부모 문안 구조(message-format.json), 가드 테스트 수정
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const raw = readFileSync(0, 'utf8');
let input = {};
try { input = JSON.parse(raw || '{}'); } catch { process.exit(0); }
const root = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
const tool = input.tool_name || '';
const ti = input.tool_input || {};

function decide(decision, reason) {
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: decision, permissionDecisionReason: reason },
  }));
  process.exit(0);
}

if (tool === 'Bash') {
  const cmd = String(ti.command || '');
  if (/\.env(?!\.example)(\.[\w-]+)?\b/.test(cmd) && /\b(cat|less|more|head|tail|grep|rg|sed|awk|cp|source|printenv|xxd|base64)\b/.test(cmd)) {
    decide('deny', '비밀값 파일(.env*)을 읽는 명령은 막혀 있습니다 (AGENTS.md 규칙 10).');
  }
  if (/git\s+push\b.*(--force|\s-f\b)/.test(cmd)) decide('deny', '강제 푸시는 막혀 있습니다.');
  // 패키지 추가는 확인 없이 하되, 금지 패키지만 막는다 (CI 변경 감시도 같은 규칙)
  if (/\b(pnpm|npm|yarn)\s+(add|install|i)\b/.test(cmd)) {
    if (/solapi|coolsms|aligo|twilio|nhncloud|alimtalk|bizm|@vonage/i.test(cmd)) decide('deny', '문자 발송 패키지는 추가하지 않습니다 (ADR 0002, 발송은 클래스데이 엑셀).');
    if (/@anthropic-ai\/sdk|\bopenai\b/.test(cmd)) decide('deny', 'AI SDK는 Phase 9(선택)에서만 추가합니다 (ADR 0009). Phase 9를 시작할 때 이 줄을 사용자 확인 후 고칩니다.');
  }
  if (/gh\s+pr\s+merge\b.*--admin/.test(cmd)) decide('deny', '검사를 건너뛰는 병합(--admin)은 막혀 있습니다.');
  if (/gh\s+pr\s+merge\b/.test(cmd) && process.env.HARNESS_HEADLESS === '1') decide('deny', '자동 실행에서는 병합하지 않습니다. 대화형 세션에서 사용자 확인 후 병합하세요.');
  if (/git\s+push\b.*\b(origin\s+)?(HEAD:)?(main|master)\b/.test(cmd)) decide('deny', 'main에 직접 푸시하지 않습니다. Phase 브랜치로 푸시하고 PR을 만드세요.');
  if (/drizzle-kit\s+push/.test(cmd)) decide('deny', 'drizzle-kit push 대신 db:generate → db:migrate를 씁니다 (/db-change).');
  process.exit(0);
}

const file = ti.file_path || ti.notebook_path;
if (!file) process.exit(0);
const abs = path.isAbsolute(file) ? file : path.join(root, file);
const rel = path.relative(root, abs).split(path.sep).join('/');
const base = path.basename(rel);
const exists = existsSync(abs);

if (/^\.env/.test(base) && base !== '.env.example') {
  decide('deny', `${rel}: 비밀값 파일은 고치지 않습니다. 필요한 변수는 .env.example에 추가하고 사용자에게 알리세요.`);
}
if (/^prompts\/.+_v\d+\.md$/.test(rel) && exists) {
  decide('deny', `${rel}: 기존 프롬프트 버전은 고치지 않습니다. /prompt-bump로 새 버전을 만드세요.`);
}
if (/^drizzle\/.+\.sql$/.test(rel) && exists) {
  decide('deny', `${rel}: 이미 만든 마이그레이션은 고치지 않습니다. 새 마이그레이션을 만드세요 (/db-change).`);
}
if (rel.startsWith('docs/design/mockups/') && exists) {
  decide('deny', `${rel}: 시안은 기준 파일이라 고치지 않습니다. 바뀐 시안은 새 날짜 파일로 추가하세요.`);
}
if (rel === 'config/cosmo/message-format.json') {
  decide('ask', '학부모에게 나가는 문안 구조를 바꿉니다. 사용자 확인이 필요합니다.');
}
if (rel.startsWith('tests/guards/') && exists) {
  decide('ask', `${rel}: 가드 테스트를 고칩니다. 규칙을 약화하는 변경이 아닌지 사용자 확인이 필요합니다.`);
}
process.exit(0);
