---
paths:
  - "src/app/r/**"
  - "src/components/report/**"
  - "src/server/report/**"
  - "config/cosmo/report-sections.json"
---
# 리포트 페이지 규칙
- `src/app/r/[token]/AGENTS.md`와 `docs/spec/report-screens.md`를 먼저 읽는다
- `approved`만 읽는다. 사진은 `report_media.included = true`만, 서명 URL로
- 학부모에게 보이는 고정 문구는 `config/cosmo/message-format.json`에서 읽는다
- 바꾼 뒤 `/ui-check` (휴대폰 390px, 월간은 인쇄 A4도)와 `pnpm check:copy`
