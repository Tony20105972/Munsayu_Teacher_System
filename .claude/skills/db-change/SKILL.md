---
name: db-change
description: 테이블이나 열을 추가, 변경할 때 사용한다. 스키마 수정부터 마이그레이션 생성, 적용, 되돌리기 확인, 문서 갱신까지.
---
# DB 변경

1. `docs/spec/data-model.md`의 해당 표를 읽고 바꿀 내용을 적는다 (열, 타입, null, 기본값, 인덱스, PII 여부)
2. `src/server/db/schema/<모듈>.ts` 수정. 지점 데이터면 `branch_id`, 보관 삭제면 `archived_at`
3. `pnpm db:generate` → 생성된 `drizzle/*.sql`을 열어 읽는다. 데이터 삭제(`DROP`, 열 삭제, 타입 축소)가 있으면 **멈추고 사용자에게 묻는다**
4. 사용자 확인 후 `pnpm db:migrate` → `pnpm db:rollback` → `pnpm db:migrate`
5. 쿼리 함수와 테스트를 추가하거나 고친다 (`scope` 첫 인자)
6. `docs/spec/data-model.md` 표를 실제와 맞추고 상태를 `확정`으로
7. `pnpm verify:fast`
