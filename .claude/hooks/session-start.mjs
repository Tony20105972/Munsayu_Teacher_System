#!/usr/bin/env node
// SessionStart 훅: 진행 중인 Phase가 있으면 상태 몇 줄을 맥락에 넣는다 (문서를 읽지 않아도 바로 이어갈 수 있게)
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';

let input = {};
try { input = JSON.parse(readFileSync(0, 'utf8') || '{}'); } catch { /* 없음 */ }
const root = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
// 새 대화(/clear 또는 새로 시작)면 한도 표시를 비운다. budget.mjs의 '세션 끝낸 대화' 차단과 시작 토큰은 대화마다 새로 잰다
if (input.source === 'clear' || input.source === 'startup') {
  const flag = path.join(root, '.claude', '.budget-state.json');
  try { if (existsSync(flag)) writeFileSync(flag, '{}'); } catch { /* 없어도 됨 */ }
}
if (!existsSync(path.join(root, 'docs', 'runs', 'current'))) process.exit(0);
let show = '';
try { show = execFileSync('node', [path.join(root, 'scripts', 'agent', 'state.mjs'), 'show'], { cwd: root, encoding: 'utf8', timeout: 5000 }).trim(); } catch { process.exit(0); }
if (!/ (running|blocked),/.test(show.split('\n')[0] || '')) process.exit(0);
process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'SessionStart',
  additionalContext: `진행 중인 Phase 상태:\n${show}\n사용자가 "이어서"라고 하면 /resume 절차를 따른다. 컨텍스트 아끼기: docs/agent/runbook.md 0절.` } }));
