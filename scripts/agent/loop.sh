#!/usr/bin/env bash
# 사람 없이 Phase를 여러 세션으로 이어 달린다. 세션마다 컨텍스트가 새로 시작된다.
# 사용: scripts/agent/loop.sh N   (AGENT=claude|codex, MAX_RUNS=8, MAX_TURNS=80)
set -uo pipefail
cd "$(dirname "$0")/../.."
N="${1:?Phase 번호를 주세요}"; AGENT="${AGENT:-claude}"; MAX="${MAX_RUNS:-8}"; TURNS="${MAX_TURNS:-80}"
STATE="docs/runs/phase-$N/state.md"
status() { [ -f "$STATE" ] && sed -n 's/^status: //p' "$STATE" | head -1 || echo none; }
stall=0
for i in $(seq 1 "$MAX"); do
  s=$(status)
  if [ "$s" = done ]; then echo "Phase $N 완료. 보고서: docs/reports/phase-$N.md"; exit 0; fi
  # 환경 막힘(비밀값, 배포, DB)은 사람이 고쳤는지 진단으로 확인하고 스스로 푼다 (사람이 unblock을 따로 치지 않아도 됨)
  if [ "$s" = blocked ] && grep -q '^- 환경:' "$STATE" && [ -f scripts/qa/doctor.mjs ] && node scripts/qa/doctor.mjs >/dev/null 2>&1; then
    node scripts/agent/state.mjs unblock; echo "환경 막힘이 풀려 이어서 합니다"; s=running
  fi
  if [ "$s" = blocked ]; then echo "막힘:"; node scripts/agent/state.mjs show; exit 2; fi
  # 점검 Phase는 세션을 쓰기 전에 환경부터 진단한다. 사람이 할 일이면 세션을 태우지 않고 멈춘다 (에이전트가 고칠 일은 세션 안에서)
  if [ -f scripts/qa/doctor.mjs ] && grep -q '^branch: phase-[0-9.]*/qa' "$STATE" 2>/dev/null; then
    node scripts/qa/doctor.mjs; dc=$?
    if [ "$dc" = 1 ]; then
      node scripts/agent/state.mjs block "환경: $(node -e 'const d=require("./test-results/qa-doctor.json");console.log(d.results.filter(r=>!r.ok&&r.who==="사람").map(r=>r.msg).join(" / "))')"
      echo "사람이 할 일이 있어 멈춥니다. 고친 뒤 다시 실행하면 진단이 통과하는 즉시 이어서 합니다."; exit 5
    fi
  fi
  if [ "$s" = none ]; then prompt="Phase $N 시작"; else prompt="이어서"; fi
  before=$(git rev-parse HEAD 2>/dev/null)
  echo "[$i/$MAX] $AGENT ← $prompt"
  case "$AGENT" in
    claude) HARNESS_HEADLESS=1 claude -p "$prompt" --max-turns "$TURNS" --permission-mode acceptEdits 2>&1 | tail -n 15 ;;
    codex)  HARNESS_HEADLESS=1 codex exec "$prompt" 2>&1 | tail -n 15 ;;
    *) echo "AGENT는 claude 또는 codex"; exit 1 ;;
  esac
  node scripts/agent/state.mjs show 2>/dev/null | head -n 4
  # 막힘 판정은 state.mjs session-end가 한다 (3세션 연속 진척 없음). 이것은 세션이 체크포인트도 못 하고 죽을 때의 안전장치
  if [ "$(git rev-parse HEAD 2>/dev/null)" = "$before" ] && [ "$(status)" = running ]; then stall=$((stall+1)); else stall=0; fi
  if [ "$stall" -ge 3 ]; then echo "세 세션 연속 커밋 없음. 멈춥니다. 상태 파일을 확인하세요: $STATE"; exit 4; fi
done
echo "최대 반복($MAX) 도달. 다시 실행하면 이어서 합니다."; exit 3
