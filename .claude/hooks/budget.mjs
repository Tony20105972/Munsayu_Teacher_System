#!/usr/bin/env node
// 컨텍스트 한도 훅 (PostToolUse, PreToolUse)
// - PostToolUse: 대화 기록에서 현재 컨텍스트 토큰을 추정. warn 이상이면 /checkpoint 안내, stop 이상이면 정지 표시
// - PreToolUse: 정지 표시가 있는 세션은 체크포인트에 필요한 도구만 허용
import { existsSync, openSync, readFileSync, readSync, statSync, writeFileSync, closeSync } from 'node:fs';
import path from 'node:path';

let input = {};
try { input = JSON.parse(readFileSync(0, 'utf8') || '{}'); } catch { process.exit(0); }
const root = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
const cfgPath = path.join(root, '.claude', 'budget.json');
const cfg = { warnTokens: 110000, stopTokens: 140000, warnEvery: 10000, ...(existsSync(cfgPath) ? JSON.parse(readFileSync(cfgPath, 'utf8')) : {}) };
const flagPath = path.join(root, '.claude', '.budget-state.json');
const flag = existsSync(flagPath) ? (() => { try { return JSON.parse(readFileSync(flagPath, 'utf8')); } catch { return {}; } })() : {};
const sameSession = flag.session_id && flag.session_id === input.session_id;
const out = (o) => { process.stdout.write(JSON.stringify(o)); process.exit(0); };

export function estimateTokens(file) {
  if (!file || !existsSync(file)) return 0;
  const size = statSync(file).size;
  const len = Math.min(size, 512 * 1024);
  const buf = Buffer.alloc(len);
  const fd = openSync(file, 'r'); readSync(fd, buf, 0, len, size - len); closeSync(fd);
  const lines = buf.toString('utf8').split('\n').reverse();
  for (const l of lines) {
    if (!l.includes('"usage"')) continue;
    try {
      const u = JSON.parse(l)?.message?.usage;
      if (u) return (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.output_tokens || 0);
    } catch { /* 잘린 줄 */ }
  }
  return Math.round(size / 4); // 사용량 기록이 없으면 크기로 추정
}

const ev = input.hook_event_name;
if (ev === 'PostToolUse') {
  const tokens = estimateTokens(input.transcript_path);
  const k = `${Math.round(tokens / 1000)}k`;
  if (tokens >= cfg.stopTokens) {
    writeFileSync(flagPath, JSON.stringify({ session_id: input.session_id, level: 'stop', tokens }));
    out({ hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: `컨텍스트 한도 초과: 약 ${k} 토큰 (정지 ${cfg.stopTokens / 1000}k). 이제 체크포인트에 필요한 도구만 쓸 수 있습니다. 바로 /checkpoint 하고 세션을 끝내세요.` } });
  }
  if (tokens >= cfg.warnTokens && (!sameSession || tokens - (flag.tokens || 0) >= cfg.warnEvery)) {
    writeFileSync(flagPath, JSON.stringify({ session_id: input.session_id, level: 'warn', tokens }));
    out({ hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: `컨텍스트 경고: 약 ${k} 토큰 (경고 ${cfg.warnTokens / 1000}k). 진행 중인 작업은 끝까지 하세요 (조사만 하고 저장하지 마세요. 그러면 다음 세션이 같은 조사를 반복합니다). 그 작업을 커밋한 뒤 /checkpoint. 다음 작업은 시작하지 마세요.` } });
  }
  process.exit(0);
}

if (ev === 'PreToolUse' && sameSession && flag.level === 'stop') {
  const tool = input.tool_name || '';
  const ti = input.tool_input || {};
  const file = ti.file_path ? path.relative(root, path.isAbsolute(ti.file_path) ? ti.file_path : path.join(root, ti.file_path)).split(path.sep).join('/') : '';
  const okFile = /^(docs\/runs\/|docs\/reports\/|docs\/progress\.md$)/.test(file);
  const okBash = /^\s*(git\s+(add|commit|push|status|diff|log|rev-parse)\b|node\s+scripts\/agent\/(state|phase-report)\.mjs\b)/.test(String(ti.command || ''));
  const okSkill = tool === 'Skill' && /^(checkpoint|resume)$/.test(String(ti.skill || ti.command || '').replace(/^\//, ''));
  const allowed = (['Edit', 'Write', 'MultiEdit', 'Read'].includes(tool) && okFile) || (tool === 'Bash' && okBash) || okSkill;
  if (!allowed) out({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: '컨텍스트 한도로 정지된 세션입니다. /checkpoint(상태 저장, 커밋, 푸시)만 하고 세션을 끝내세요. 새 세션에서 "이어서".' } });
}
process.exit(0);
