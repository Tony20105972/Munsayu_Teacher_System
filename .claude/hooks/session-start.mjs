#!/usr/bin/env node
// SessionStart 훅: 진행 중인 Phase가 있으면 상태 몇 줄을 맥락에 넣는다 (문서를 읽지 않아도 바로 이어갈 수 있게)
import { existsSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';

let input = {};
try { input = JSON.parse(readFileSync(0, 'utf8') || '{}'); } catch { /* 없음 */ }
const root = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
if (!existsSync(path.join(root, 'docs', 'runs', 'current'))) process.exit(0);
let show = '';
try { show = execFileSync('node', [path.join(root, 'scripts', 'agent', 'state.mjs'), 'show'], { cwd: root, encoding: 'utf8', timeout: 5000 }).trim(); } catch { process.exit(0); }
if (!/ (running|blocked),/.test(show.split('\n')[0] || '')) process.exit(0);
process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'SessionStart',
  additionalContext: `진행 중인 Phase 상태:\n${show}\n사용자가 "이어서"라고 하면 /resume 절차를 따른다. 컨텍스트 아끼기: docs/agent/runbook.md 0절.` } }));
