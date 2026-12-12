---
paths:
  - "src/app/(teacher)/**"
  - "src/components/teacher/**"
---
# 강사 화면 규칙
- `src/app/(teacher)/t/AGENTS.md`와 `docs/spec/teacher-screens.md`, 시안 `docs/design/mockups/COSMO_강사페이지_시안.html`을 본다
- 페이지마다 `requireRole`과 `scopeFor`. 다른 반 ID로 들어오면 404 (e2e로 확인)
- 휴대폰 390px에서 가로 스크롤이 생기지 않는지 `/ui-check`로 본다
- 상태 이름(메모 없음, 결석, 검토 대기, 검증 경고, 승인됨)은 사양 표를 따른다
