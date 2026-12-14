---
phase: 1
status: running
branch: phase-1/auth
doc: docs/plan/phases/phase-1-auth.md
session: 2
started: 2026-12-14 02:09
updated: 2026-12-14 02:24
---
# Phase 1 실행 상태

## 작업
- [x] 1. 로컬 Supabase: `pnpm add -D supabase --allow-build=supabase`(`pnpm-workspace.yaml`의 `onlyBuiltDependencies`에 들어감), `pnpm exec supabase init` → `supabase/config.toml` 커밋 | 확인: `pnpm exec supabase start` 후 `status`, CI '빌드, e2e'에서 로컬 Supabase가 뜸
- [x] 2. `/db-change`: branches, staff, audit_logs (+down) | 확인: 마이그레이션 적용, 되돌리기
- [x] 3. auth/types, scope + 테스트 | 확인: `scope.test.ts` | 커밋: f6d975b
- [ ] 4. audit 모듈 + actions 목록 | 확인: 단위 테스트
- [ ] 5. config 스키마와 로더 + 테스트 | 확인: `index.test.ts`
- [ ] 6. Supabase 클라이언트(server, middleware), session, login 액션, callback | 확인: `login.test.ts`
- [ ] 7. create-admin 스크립트 | 확인: 로컬에서 본사 계정 생성
- [ ] 8. org 조회와 액션 + 테스트 | 확인: `actions.test.ts`
- [ ] 9. 강사 셸, 관리자 셸, 로그인 화면 | 확인: `/ui-check` (시안 왼쪽 메뉴와 비교)
- [ ] 10. 지점, 직원 화면 | 확인: `/ui-check`
- [ ] 11. e2e auth | 확인: `pnpm test:e2e`

## 지금 하던 일
- 작업 3(auth/types, scope.ts, scope.test.ts) 완료, 커밋 f6d975b, 푸시 완료. 다음: 작업 4 audit 모듈(src/server/audit/index.ts, actions.ts) + 단위 테스트. audit()는 PgDatabase<any,any,any> 타입으로 db/tx 둘 다 받게 설계 중이었음(drizzle-orm pg-core). AuditAction: staff.invite, staff.role_change, staff.deactivate, staff.reactivate, branch.create, branch.update. summary에 이름/이메일/전화번호 넣지 않기.

## 막힌 것
- 없음

## 세션 기록
| 세션 | 시작 | 끝 | 끝난 이유 | 완료한 작업 |
|---|---|---|---|---|
| 1 | 2026-12-14 02:09 | 2026-12-14 02:17 | 한도 | 1, 2 |
| 2 | 2026-12-14 02:19 | 2026-12-14 02:24 | 한도 | 3 |
