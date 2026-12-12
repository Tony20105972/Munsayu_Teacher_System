---
paths:
  - "src/server/db/**"
  - "drizzle/**"
  - "src/server/*/queries.ts"
---
# DB 규칙
- `src/server/db/AGENTS.md`와 `docs/spec/data-model.md`를 먼저 읽는다
- 스키마 변경은 `/db-change` 절차. `drizzle-kit push`는 막혀 있다
- 쿼리 함수는 첫 인자로 `scope`를 받고 `branch_id` 또는 `class_id`로 거른다. 예외는 `// scope-exempt: 이유`
- PII 열을 새로 만들면 데이터 모델 문서에 `PII` 표시
- 확정한 테이블은 데이터 모델 문서 상태를 `확정`으로 바꾼다
