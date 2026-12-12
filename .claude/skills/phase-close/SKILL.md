---
name: phase-close
description: Phase의 모든 작업이 끝났을 때 완료 기준을 확인하고 점검 에이전트를 돌린 뒤 보고서(docs/reports/phase-N.md)를 쓰고 PR을 만들고, CI 통과 후 사용자에게 한 번 확인받아 main에 병합한다. 사용자가 "병합"이라고 해도 쓴다.
---
# Phase 닫기와 보고서

절차 원본: `docs/agent/runbook.md` 4절.

1. `pnpm verify` (실패 3번이면 `state.mjs block`)
2. 설계 문서 '완료 기준'을 하나씩 확인, 증거 모으기 (테스트 이름, 명령 결과 한 줄, `artifacts/screens/` 경로)
3. 해당 점검 에이전트만: DB 조회 → `scope-auditor`, AI 입력, 로그, 사진 → `pii-auditor`, 학부모 문장 → `copy-reviewer`, 화면 → `spec-checker`. 지적은 고치거나 이유를 적음
4. `node scripts/agent/phase-report.mjs N` → `docs/reports/phase-N.facts.md`
5. `docs/agent/report-template.md` 양식으로 `docs/reports/phase-N.md`. 숫자와 목록은 facts에서 옮기고, 판단과 남은 문제만 직접 쓴다. 150줄 이내
6. `docs/progress.md` 현재 Phase를 N+1로, `node scripts/agent/state.mjs finish`
7. 커밋 `docs(phase-N): 보고서`, 푸시, `gh pr create --base main --title "Phase N: <이름>" --body-file docs/reports/phase-N.md`
8. `gh pr checks <번호> --watch`. 실패면 고쳐서 푸시 (3번 넘으면 block)
9. 사용자에게 요약 3줄 + PR 주소 + CI 결과 + 변경 감시 주의 사항, 그리고 **"main에 병합할까요?" 한 번 묻기** (AskUserQuestion이 있으면 그것으로)
   - 승인 → `gh pr merge <번호> --merge --delete-branch`, `git switch main && git pull --ff-only`, 진행표에 한 줄 커밋은 다음 Phase 브랜치에서
   - CI 실패 PR은 병합하지 않는다. `--admin` 금지. 자동 실행이면 묻지 말고 PR까지만
