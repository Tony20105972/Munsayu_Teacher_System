---
name: phase
description: COSMO 플랫폼 Phase를 시작해 끝까지 실행한다. 사용자가 "Phase N", "Phase N 시작", "/phase N"이라고만 해도 쓴다. 점검, 브랜치, 상태 파일, 작업 반복, 닫기와 보고서까지.
---
# Phase 실행

인자: Phase 번호 N. 절차 원본은 `docs/agent/runbook.md` 1절과 2절. 아래만 따른다.

1. `node scripts/agent/preflight.mjs N` (JSON 몇 줄만 본다)
   - `ok: false` → 문제를 한 줄씩 알리고 멈춤
   - `unansweredStops > 0` → 그 항목들을 한 번에 묻는다. 답을 `docs/runs/phase-N/answers.md`에 적는다. 대화형이 아니면 `node scripts/agent/state.mjs block "멈춤 항목 답 필요"` 후 끝
   - `resume: true` → `/resume`로 넘어간다
2. `git switch -c <branch>` (있으면 `git switch <branch>`), `node scripts/agent/state.mjs init N`, 커밋 `chore(phase-N): 실행 시작`, 푸시
3. 작업 반복 (runbook 2절 3번): start → 설계의 해당 절만 읽기 → 테스트 먼저 → 구현 → `pnpm verify:fast` → 커밋, 푸시 → done
4. 한도 경고(훅 메시지 "컨텍스트")가 오면 지금 작업을 끝내고 `/checkpoint`. `state.mjs done`이 "세션 작업 한도"를 알리면 다음 작업을 시작하지 않고 `/checkpoint` (끝난 이유 "작업 수")
5. 모든 작업이 끝나면 `/phase-close`

지키기: 다른 Phase 문서와 시안 HTML 전체를 읽지 않는다. 명령 출력은 줄여서 본다. 작업 하나에 커밋 하나.
