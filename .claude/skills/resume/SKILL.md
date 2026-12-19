---
name: resume
description: 끊긴 Phase 실행을 상태 파일에서 이어받는다. 사용자가 "이어서", "계속", "/resume"이라고 하면 쓴다. 새 세션의 첫 명령.
---
# 이어서

0. 이 대화가 이미 길면(이전 세션의 내용이 위에 남아 있으면) 사용자에게 `/clear` 후 다시 `이어서`를 부탁하고 멈춘다
1. `node scripts/agent/state.mjs show` (몇 줄)
2. `blocked` → 막힌 이유가 `환경:`으로 시작하면 `pnpm qa:doctor`를 먼저 돌린다. 0이면 사람이 이미 고친 것: `state.mjs unblock` 하고 계속. 아니면(또는 `결정:`, `진척:`) 막힌 이유와 필요한 것을 알리고 멈춤. 사용자가 답하면 `answers.md`에 적고 `node scripts/agent/state.mjs unblock`
3. `done` → PR이 아직 열려 있으면 `/phase-close` 8번(CI 확인)과 9번(병합 확인)부터. 병합됐으면 "Phase N 완료, 보고서 docs/reports/phase-N.md" 한 줄로 끝
4. 브랜치가 상태의 branch와 다르면 `git switch <branch>`, `git pull --ff-only`
5. 점검 Phase(브랜치가 `/qa`로 끝남)면 `/qa`의 '세션 시작'(진단, brief)부터. 그 밖에는 '지금 하던 일'이 있으면 그것부터. 그다음 `/phase`의 3~5번(작업 반복, 한도, 닫기)을 그대로
