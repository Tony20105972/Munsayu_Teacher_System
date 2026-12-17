---
name: qa
description: 점검 Phase(5.5 등)에서 점검 목록의 항목을 하나씩 실행하고, 실패하면 재현 테스트, 수정, 기록, 재확인까지 한 번에 하는 루프. 점검 Phase의 작업 2~8을 할 때, 또는 사용자가 "점검", "QA", "QA-A04 다시 봐"라고 하면 쓴다.
---
# 점검 루프

원본: `docs/plan/phases/phase-5.5-qa.md` 3절. 목록과 기록은 `node scripts/agent/qa.mjs`로만 바꾼다.

1. `node scripts/agent/qa.mjs show <관점>` → 열린 버그가 있으면 그것부터, 없으면 '다음' 항목
2. '확인' 방법대로 실행. 흐름은 `tests/qa/<관점>.spec.ts`에 테스트로 쓰고 미리보기에서 `pnpm qa:e2e -- -g <항목 ID>`
3. 통과 → `qa.mjs pass <ID> "<증거 한 줄>"`, 다음 항목으로
4. 실패 → `qa.mjs fail <ID> "<증상>" <높음|중간|낮음>` → `docs/qa/bugs.md`의 재현, 원인 줄 채우기
5. 고치기: 재현 테스트 먼저(실패 확인) → 원인만 수정 → `pnpm verify:fast` → 커밋 `fix(<모듈>): <증상> (BUG-NNN)`, 푸시 → `qa.mjs fixed BUG-NNN <커밋> "<테스트>"` → `node scripts/qa/wait-deploy.mjs` → 다시 실행해 `pass`
6. 한 세션에 못 고치거나 멈추고 물을 결정이면 `qa.mjs hold <ID> "<질문>"`, `docs/runs/phase-N/answers.md`에 질문, 다음 항목
7. `qa.mjs show <관점>`이 '끝'이면 `state.mjs done <작업 번호> <커밋>`. 높음 버그를 고친 관점이면 중간 병합을 한 번 묻는다

지키기: 운영 주소와 운영 DB에서 점검하지 않는다. 기록에 학생 이름, 전화번호를 쓰지 않는다. 캡처 이미지는 화면 관점과 실패 증거에만 연다. 한도 경고(훅 메시지 "컨텍스트")가 오면 지금 항목까지만 끝내고 `/checkpoint`.
