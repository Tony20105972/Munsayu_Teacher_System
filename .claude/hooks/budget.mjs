#!/usr/bin/env node
// 세션 한도 훅 (PostToolUse, PreToolUse). 정책: docs/decisions/0014-session-budget.md
// - 한도는 컨텍스트 토큰으로 정한다: warn = min(warnTokens, maxWarnRatio × contextWindow), stop은 같은 식.
//   비율 상한은 창이 작은 모델로 바뀌었을 때 한도가 창을 넘지 않게 하는 안전장치다.
// - PostToolUse: 대화 기록에서 현재 컨텍스트 토큰을 읽는다. warn 이상이면 /checkpoint 안내, stop 이상이면 정지 표시.
//   진척 감시: 커밋이나 완료 기록 없이 stallMinutes가 지나면 알린다 (막지는 않는다).
//   빌드, 테스트, CI, 배포 대기처럼 느린 명령에 걸린 시간은 빼고 잰다.
//   calibratedModel과 다른 모델이 보이면 세션당 한 번 알린다.
// - PreToolUse: 느린 명령의 시작 시각을 적고, 정지 표시가 있는 세션은 체크포인트에 필요한 도구만 허용한다.
// - 같은 대화에서 세션을 끝낸 뒤(state.mjs session-end) 다시 일하려 하면 막는다: /clear 후 새 대화에서 이어서.
//   같은 대화로 이어 가면 쌓인 컨텍스트를 매번 다시 읽어, 새 세션이 시작하자마자 마무리 구간에 들어간다.
// - 새 대화의 첫 토큰을 startTokens로 남기고, startWarnTokens(50k)를 넘겨 시작했으면 /clear를 권한다 (state.mjs session-end가 세션 기록에 '시작→끝'으로 옮긴다).
// 시각은 HARNESS_NOW(밀리초)가 있으면 그것을 쓴다 (테스트용).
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
const cfg = {
  warnEvery: 25000,
  maxWarnRatio: 0.5,
  maxStopRatio: 0.7,
  stallMinutes: 12,
  ...fileCfg,
};
if (typeof cfg.contextWindow !== "number" || !cfg.contextWindow) {
  throw new Error(
    ".claude/budget.json에 contextWindow(모델 컨텍스트 창 크기, 토큰)가 없습니다. /context로 확인해 적으세요.",
  );
}
if (typeof cfg.warnTokens !== "number" || typeof cfg.stopTokens !== "number") {
  throw new Error(".claude/budget.json에 warnTokens/stopTokens가 없습니다.");
}
const warnTokens = Math.round(
  Math.min(cfg.warnTokens, cfg.contextWindow * cfg.maxWarnRatio),
);
const stopTokens = Math.round(
  Math.min(cfg.stopTokens, cfg.contextWindow * cfg.maxStopRatio),
);
const now = Number(process.env.HARNESS_NOW) || Date.now();
const flagPath = path.join(root, ".claude", ".budget-state.json");
const prev = existsSync(flagPath)
  ? (() => {
      try {
        return JSON.parse(readFileSync(flagPath, "utf8"));
      } catch {
        return {};
      }
    })()
  : {};
const sameSession = !!prev.session_id && prev.session_id === input.session_id;
// 세션이 바뀌면 시계와 표시를 새로 시작한다
const flag = sameSession
  ? { ...prev }
  : {
      session_id: input.session_id,
      sessionStartAt: now,
      lastProgressAt: now,
      excludedMs: 0,
    };
const save = () => writeFileSync(flagPath, JSON.stringify(flag));
const out = (o) => {
  process.stdout.write(JSON.stringify(o));
  process.exit(0);
};

// 기다리는 시간이 긴 명령: 이 시간은 진척 감시에서 뺀다
export const SLOW =
  /\b(pnpm\s+(verify|test|build|screens|db:\w+|qa\S*)|playwright|next\s+build|gh\s+(pr\s+checks|run\s+(watch|view))|scripts\/qa\/|sleep\s+\d|vercel\b)/;
// 진척으로 치는 명령: 커밋(체크포인트 제외), 상태 파일의 완료와 점검 항목 기록
export const PROGRESS =
  /(\bgit\s+commit\b(?![^\n]*체크포인트)|scripts\/agent\/state\.mjs\s+(done|progress)\b|scripts\/agent\/qa\.mjs\s+(pass|fail|hold|fixed|sync)\b)/;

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
const command = String(input.tool_input?.command || "");

if (ev === "PostToolUse") {
  const messages = [];
  const { tokens, model } = readLatestUsage(input.transcript_path);
  const k = (n) => `${Math.round(n / 1000)}k`;

  if (flag.startTokens === undefined && tokens > 0) {
    flag.startTokens = tokens;
    // 새 대화의 기본 크기는 30k 안팎이다. startWarnTokens를 넘겨 시작했으면 이전 대화가 남아 예산을 먼저 쓴 것
    const startWarn = Math.min(cfg.startWarnTokens ?? warnTokens, warnTokens);
    if (tokens >= startWarn)
      messages.push(
        `이 대화는 이미 약 ${k(tokens)} 토큰으로 시작했습니다 (새 대화는 30k 안팎, 마무리 ${k(warnTokens)}). 이전 대화를 비우지 않은 것 같습니다. 작업을 시작하지 말고 사용자에게 /clear 후 "이어서"를 부탁하세요.`,
      );
  }
  if (
    input.tool_name === "Bash" &&
    /scripts\/agent\/state\.mjs\s+session-end\b/.test(command)
  )
    flag.ended = true;

  // 진척 감시
  if (flag.slowStartAt) {
    flag.excludedMs = (flag.excludedMs || 0) + (now - flag.slowStartAt);
    flag.slowStartAt = null;
  }
  if (input.tool_name === "Bash" && PROGRESS.test(command)) {
    flag.lastProgressAt = now;
    flag.excludedMs = 0;
    flag.stallNotifiedAt = null;
  }
  const activeMin = Math.floor(
    (now - (flag.lastProgressAt || now) - (flag.excludedMs || 0)) / 60000,
  );
  const stallMs = cfg.stallMinutes * 60000;
  if (
    activeMin >= cfg.stallMinutes &&
    (!flag.stallNotifiedAt || now - flag.stallNotifiedAt >= stallMs)
  ) {
    flag.stallNotifiedAt = now;
    messages.push(
      `진척 감시: 약 ${activeMin}분째 커밋이나 완료 기록이 없습니다 (빌드, 테스트 대기 제외). 조사만 길어지고 있으면 지금까지 알아낸 것을 테스트나 작업 중 커밋(wip)으로 남기고, 작업이 크면 쪼개세요. 막혔으면 이유를 state.mjs note로 적고 /checkpoint.`,
    );
  }

  // 모델 바뀜 (세션당 한 번)
  if (
    model &&
    cfg.calibratedModel &&
    model !== cfg.calibratedModel &&
    !flag.modelNotified
  ) {
    flag.modelNotified = true;
    messages.push(
      `모델이 바뀜(${model} ≠ ${cfg.calibratedModel}): /context로 창 크기를 확인하고 budget.json의 contextWindow와 calibratedModel을 맞추세요.`,
    );
  }

  // 토큰 한도
  const lastWarned = sameSession ? prev.tokens || 0 : 0;
  if (tokens >= stopTokens) {
    flag.level = "stop";
    messages.unshift(
      `컨텍스트 한도 초과: 약 ${k(tokens)} 토큰 (정지 ${k(stopTokens)}). 이제 체크포인트에 필요한 도구만 쓸 수 있습니다. 바로 /checkpoint 하고 세션을 끝내세요.`,
    );
    flag.tokens = tokens;
  } else if (
    tokens >= warnTokens &&
    (flag.level !== "warn" || tokens - lastWarned >= cfg.warnEvery)
  ) {
    flag.level = "warn";
    messages.unshift(
      `컨텍스트 마무리 구간: 약 ${k(tokens)} 토큰 (마무리 ${k(warnTokens)}, 정지 ${k(stopTokens)}). 진행 중인 작업은 끝까지 하세요 (조사만 하고 저장하지 않으면 다음 세션이 같은 조사를 반복합니다). 그 작업을 커밋한 뒤 /checkpoint. 새 작업은 시작하지 마세요.`,
    );
    flag.tokens = tokens;
  }
  flag.lastTokens = tokens; // state.mjs session-end가 세션 기록에 옮긴다
  save();
  if (messages.length)
    out({
      hookSpecificOutput: {
        hookEventName: "PostToolUse",
        additionalContext: messages.join(" "),
      },
    });
  process.exit(0);
}

if (ev === "PreToolUse") {
  if (sameSession && (flag.level === "stop" || flag.ended)) {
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
    const okFile =
      /^(docs\/runs\/|docs\/reports\/|docs\/qa\/|docs\/progress\.md$)/.test(
        file,
      );
    const okBash =
      /^\s*(git\s+(add|commit|push|status|diff|log|rev-parse)\b|node\s+scripts\/agent\/(state|phase-report|qa)\.mjs\b)/.test(
        command,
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
          permissionDecisionReason: flag.ended
            ? '이 대화에서는 세션을 이미 끝냈습니다 (state.mjs session-end). 체크포인트 커밋, 푸시만 하고 멈추세요. 사용자에게 "/clear 후 이어서"를 부탁하세요 (같은 대화로 이어 가면 쌓인 컨텍스트를 다시 읽어 토큰이 두세 배 듭니다).'
            : '컨텍스트 한도로 정지된 세션입니다. /checkpoint(상태 저장, 커밋, 푸시)만 하고 세션을 끝내세요. 새 세션에서 "이어서".',
        },
      });
  }
  if (input.tool_name === "Bash" && SLOW.test(command)) {
    flag.slowStartAt = now;
    save();
  } else if (!sameSession) {
    save();
  }
}
process.exit(0);
