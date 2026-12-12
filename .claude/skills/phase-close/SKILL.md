---
name: phase-close
description: COSMO 플랫폼의 Phase를 끝낼 때 사용한다. 완료 기준과 공통 조건을 점검하고 점검 에이전트를 돌린 뒤 진행표를 갱신하고 보고한다.
---
# Phase 닫기

1. `pnpm verify` 실행. 실패하면 고치고 다시 (3번 넘게 실패하면 멈추고 보고)
2. `docs/plan/phases.md` 해당 카드의 완료 기준을 하나씩 확인하고 증거를 모은다 (테스트 이름, 명령 출력 요약, 캡처 파일 경로)
3. 마이그레이션이 있었으면 `pnpm db:rollback` → `pnpm db:migrate`를 확인한다 (실행 전 사용자 확인)
4. 바뀐 화면은 `/ui-check`
5. 점검 에이전트를 돌린다 (해당되는 것만)
   - DB 조회를 추가했으면 `scope-auditor`
   - AI 입력, 로그, 사진, URL을 다뤘으면 `pii-auditor`
   - 학부모에게 보이는 문장을 바꿨으면 `copy-reviewer`
   - 화면을 만들었으면 `spec-checker`
   지적 사항은 고치거나, 고치지 않을 이유를 진행표에 적는다
6. `docs/progress.md`: 완료 표시, 기록 절에 한 일과 증거, 다음 Phase를 현재 Phase로
7. 사용자에게 보고: 완료 기준별 결과, 남은 문제, 임시 결정, PR을 만들지 묻기 (`main` 직접 병합 금지)
