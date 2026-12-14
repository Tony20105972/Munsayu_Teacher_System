---
phase: 1
status: running
branch: phase-1/auth
doc: docs/plan/phases/phase-1-auth.md
session: 4
started: 2026-12-14 02:09
updated: 2026-12-14 02:38
---
# Phase 1 실행 상태

## 작업
- [x] 1. 로컬 Supabase: `pnpm add -D supabase --allow-build=supabase`(`pnpm-workspace.yaml`의 `onlyBuiltDependencies`에 들어감), `pnpm exec supabase init` → `supabase/config.toml` 커밋 | 확인: `pnpm exec supabase start` 후 `status`, CI '빌드, e2e'에서 로컬 Supabase가 뜸
- [x] 2. `/db-change`: branches, staff, audit_logs (+down) | 확인: 마이그레이션 적용, 되돌리기
- [x] 3. auth/types, scope + 테스트 | 확인: `scope.test.ts` | 커밋: f6d975b
- [x] 4. audit 모듈 + actions 목록 | 확인: 단위 테스트 | 커밋: 1bdde8c
- [x] 5. config 스키마와 로더 + 테스트 | 확인: `index.test.ts` | 커밋: ca53cd8
- [ ] 6. Supabase 클라이언트(server, middleware), session, login 액션, callback | 확인: `login.test.ts`
- [ ] 7. create-admin 스크립트 | 확인: 로컬에서 본사 계정 생성
- [ ] 8. org 조회와 액션 + 테스트 | 확인: `actions.test.ts`
- [ ] 9. 강사 셸, 관리자 셸, 로그인 화면 | 확인: `/ui-check` (시안 왼쪽 메뉴와 비교)
- [ ] 10. 지점, 직원 화면 | 확인: `/ui-check`
- [ ] 11. e2e auth | 확인: `pnpm test:e2e`

## 지금 하던 일
- 작업 5(config) 완료·커밋·푸시. 작업 6(Supabase 클라이언트, session, login, callback, middleware) 시작: 아직 코드 작성 안 함, 조사만 함. 주의: 이 Next.js(16.5.1)는 middleware.ts가 deprecated, src/proxy.ts에 export function proxy(request) 형태로 써야 함(phase 문서의 src/middleware.ts는 틀림, proxy.ts로 만들 것, 임시 결정으로 progress.md에 기록). cookies()는 async. env.ts에 이미 NEXT_PUBLIC_SUPABASE_URL/ANON_KEY, SUPABASE_SERVICE_ROLE_KEY 있음, APP_URL은 아직 없어 추가 필요(.env.example, env.ts). @supabase/ssr 0.12.7, @supabase/supabase-js 2.120.0 설치됨. 다음에 만들 파일: src/server/supabase/server.ts(createServerClient, cookies()로 get/set/remove), src/server/supabase/middleware.ts 또는 proxy 안에서 직접, src/server/auth/session.ts(getCurrentStaff with React cache, requireStaff, requireRole), src/server/auth/login.ts(requestMagicLink 'use server', signOut), src/app/auth/callback/route.ts, src/proxy.ts. 테스트: src/server/auth/login.test.ts (Supabase 클라이언트 mock, 미등록 이메일도 같은 문구/signInWithOtp 호출 안 함).

## 막힌 것
- 없음

## 세션 기록
| 세션 | 시작 | 끝 | 끝난 이유 | 완료한 작업 |
|---|---|---|---|---|
| 1 | 2026-12-14 02:09 | 2026-12-14 02:17 | 한도 | 1, 2 |
| 2 | 2026-12-14 02:19 | 2026-12-14 02:24 | 한도 | 3 |
| 3 | 2026-12-14 02:30 | 2026-12-14 02:34 | 한도 | 4 |
| 4 | 2026-12-14 02:35 | 2026-12-14 02:38 | 한도 | 5 |
