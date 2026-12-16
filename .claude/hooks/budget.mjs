#!/usr/bin/env node
// 컨텍스트 한도 훅 (PostToolUse, PreToolUse)
// - 한도는 절대 토큰 수가 아니라 contextWindow(모델 컨텍스트 창) × warnRatio/stopRatio로 정한다.
//   모델이 바뀌면 창 크기도 바뀌므로, 절대값으로 고정하면 세션이 너무 일찍 끝나거나 늦게 멈춘다.
// - PostToolUse: 대화 기록에서 현재 컨텍스트 토큰을 추정. warn 이상이면 /checkpoint 안내, stop 이상이면 정지 표시
//   같은 세션에서 calibratedModel과 다른 모델이 보이면 한 번만 알린다 (막지는 않는다)
// - PreToolUse: 정지 표시가 있는 세션은 체크포인트에 필요한 도구만 허용
import {
  existsSync,
  openSync,
  readFileSync,
  readSync,
  statSync,
  writeFileSync,
  closeSync,
} from "node:fs";
import path from "node:path";

let input = {};
try {
  input = JSON.parse(readFileSync(0, "utf8") || "{}");
} catch {
  process.exit(0);
}
const root = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
const cfgPath = path.join(root, ".claude", "budget.json");
const fileCfg = existsSync(cfgPath)
  ? JSON.parse(readFileSync(cfgPath, "utf8"))
  : {};
const cfg = { warnEvery: 25000, ...fileCfg };
if (typeof cfg.contextWindow !== "number" || !cfg.contextWindow) {
  throw new Error(
    ".claude/budget.json에 contextWindow(모델 컨텍스트 창 크기, 토큰)가 없습니다. /context로 확인해 적으세요.",
  );
}
if (typeof cfg.warnRatio !== "number" || typeof cfg.stopRatio !== "number") {
  throw new Error(".claude/budget.json에 warnRatio/stopRatio가 없습니다.");
}
const warnTokens = Math.round(cfg.contextWindow * cfg.warnRatio);
const stopTokens = Math.round(cfg.contextWindow * cfg.stopRatio);
const flagPath = path.join(root, ".claude", ".budget-state.json");
const flag = existsSync(flagPath)
  ? (() => {
      try {
        return JSON.parse(readFileSync(flagPath, "utf8"));
      } catch {
        return {};
      }
    })()
  : {};
const sameSession = flag.session_id && flag.session_id === input.session_id;
const out = (o) => {
  process.stdout.write(JSON.stringify(o));
  process.exit(0);
};

// /context가 보여 주는 "지금 창에 들어있는 토큰"과 같은 정의: 캐시 포함 입력 토큰 합.
// output_tokens(이번 응답이 만든 토큰)은 다음 차례 입력에 포함될 때 input/cache 쪽에 다시 잡히므로 더하지 않는다.
export function readLatestUsage(file) {
  if (!file || !existsSync(file)) return { tokens: 0, model: null };
  const size = statSync(file).size;
  const len = Math.min(size, 512 * 1024);
  const buf = Buffer.alloc(len);
  const fd = openSync(file, "r");
  readSync(fd, buf, 0, len, size - len);
  closeSync(fd);
  const lines = buf.toString("utf8").split("\n").reverse();
  for (const l of lines) {
    if (!l.includes('"usage"')) continue;
    try {
      const msg = JSON.parse(l)?.message;
      const u = msg?.usage;
      if (u)
        return {
          tokens:
            (u.input_tokens || 0) +
            (u.cache_creation_input_tokens || 0) +
            (u.cache_read_input_tokens || 0),
          model: msg.model || null,
        };
    } catch {
      /* 잘린 줄 */
    }
  }
  return { tokens: Math.round(size / 4), model: null }; // 사용량 기록이 없으면 크기로 추정
}

const ev = input.hook_event_name;
if (ev === "PostToolUse") {
  const { tokens, model } = readLatestUsage(input.transcript_path);
  const k = `${Math.round(tokens / 1000)}k`;
  const alreadyNotified = sameSession && flag.modelNotified;
  const modelChanged =
    !!model &&
    !!cfg.calibratedModel &&
    model !== cfg.calibratedModel &&
    !alreadyNotified;
  const modelNotice = modelChanged
    ? ` 모델이 바뀜(${model} ≠ ${cfg.calibratedModel}): /context로 창 크기를 확인하고 budget.json을 맞추세요.`
    : "";
  const modelNotified = alreadyNotified || modelChanged;
  const save = (level) =>
    writeFileSync(
      flagPath,
      JSON.stringify({
        session_id: input.session_id,
        level,
        tokens,
        modelNotified,
      }),
    );

  if (tokens >= stopTokens) {
    save("stop");
    out({
      hookSpecificOutput: {
        hookEventName: "PostToolUse",
        additionalContext: `컨텍스트 한도 초과: 약 ${k} 토큰 (정지 ${Math.round(stopTokens / 1000)}k). 이제 체크포인트에 필요한 도구만 쓸 수 있습니다. 바로 /checkpoint 하고 세션을 끝내세요.${modelNotice}`,
      },
    });
  }
  if (
    tokens >= warnTokens &&
    (!sameSession || tokens - (flag.tokens || 0) >= cfg.warnEvery)
  ) {
    save("warn");
    out({
      hookSpecificOutput: {
        hookEventName: "PostToolUse",
        additionalContext: `컨텍스트 경고: 약 ${k} 토큰 (경고 ${Math.round(warnTokens / 1000)}k). 진행 중인 작업은 끝까지 하세요 (조사만 하고 저장하지 마세요. 그러면 다음 세션이 같은 조사를 반복합니다). 그 작업을 커밋한 뒤 /checkpoint. 다음 작업은 시작하지 마세요.${modelNotice}`,
      },
    });
  }
  if (modelChanged) {
    save(sameSession ? flag.level : undefined);
    out({
      hookSpecificOutput: {
        hookEventName: "PostToolUse",
        additionalContext: modelNotice.trim(),
      },
    });
  }
  process.exit(0);
}

if (ev === "PreToolUse" && sameSession && flag.level === "stop") {
  const tool = input.tool_name || "";
  const ti = input.tool_input || {};
  const file = ti.file_path
    ? path
        .relative(
          root,
          path.isAbsolute(ti.file_path)
            ? ti.file_path
            : path.join(root, ti.file_path),
        )
        .split(path.sep)
        .join("/")
    : "";
  const okFile = /^(docs\/runs\/|docs\/reports\/|docs\/progress\.md$)/.test(
    file,
  );
  const okBash =
    /^\s*(git\s+(add|commit|push|status|diff|log|rev-parse)\b|node\s+scripts\/agent\/(state|phase-report)\.mjs\b)/.test(
      String(ti.command || ""),
    );
  const okSkill =
    tool === "Skill" &&
    /^(checkpoint|resume)$/.test(
      String(ti.skill || ti.command || "").replace(/^\//, ""),
    );
  const allowed =
    (["Edit", "Write", "MultiEdit", "Read"].includes(tool) && okFile) ||
    (tool === "Bash" && okBash) ||
    okSkill;
  if (!allowed)
    out({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason:
          '컨텍스트 한도로 정지된 세션입니다. /checkpoint(상태 저장, 커밋, 푸시)만 하고 세션을 끝내세요. 새 세션에서 "이어서".',
      },
    });
}
process.exit(0);
