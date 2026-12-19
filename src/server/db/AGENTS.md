# src/server/db: 스키마와 DB 접근

## 규칙
- 스키마는 `schema/` 아래 모듈별 파일(`org.ts`, `roster.ts`, `lessons.ts` ...)로 나눈다. 초안은 `docs/spec/data-model.md`
- 스키마 변경은 `/db-change` 절차로: 스키마 수정 → `pnpm db:generate` → 생성된 SQL 읽고 확인 → `pnpm db:migrate` → `pnpm db:rollback` → 다시 migrate
- 이미 적용된 `drizzle/*.sql`은 고치지 않는다. 새 마이그레이션을 만든다
- 테이블마다 `id`(uuid), `created_at`, `updated_at`. 지점에 속하는 데이터는 `branch_id`를 가진다 (scopeFor가 쓴다)
- 개인정보 열(학생 이름, 보호자 이름, 전화번호)은 테이블 주석에 `PII`라고 적는다
- 삭제는 숨기기(`archived_at`)와 완전 삭제를 함께 둔다 (ADR 0016). 완전 삭제는 `src/server/deletion/`에서만, 딸린 행은 외래 키 cascade, 직원을 가리키는 작성자 열은 set null. 새 테이블의 외래 키도 이 규칙을 따른다. 감사 로그를 남긴다
- 쿼리 함수는 각 모듈(`src/server/<모듈>/queries.ts`)에 두고 첫 인자로 `scope`를 받는다. 이 폴더에는 스키마와 클라이언트만 둔다
