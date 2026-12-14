---
phase: 1
status: running
branch: phase-1/auth
doc: docs/plan/phases/phase-1-auth.md
session: 5
started: 2026-12-14 02:09
updated: 2026-12-14 02:47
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
- 작업 6 코드 작성 중, 아직 미완성 (커밋은 WIP). 완료 5개 파일: src/server/supabase/server.ts(createClient, getAll/setAll), src/proxy.ts(middleware->proxy 개명, /t,/admin 보호, matcher 전체 제외 _next/favicon), src/server/auth/session.ts(getCurrentStaff cache(), requireStaff, requireRole), src/server/auth/login.ts(requestMagicLinkFor는 deps{db,signInWithOtp,emailRedirectTo} 주입받는 순수 함수, requestMagicLink/signOut은 'use server' 인라인 지시어로 감싼 얇은 래퍼 — 파일 최상단에 'use server' 쓰면 requestMagicLinkFor도 action이 되어 버려서 인라인으로 뺌), src/server/auth/login.test.ts(PGlite, branch 하나 만들고 teacher 2명 active/inactive, signInWithOtp mock). env.ts/.env.example에 APP_URL 추가. vitest.config.ts에 server-only를 vitest.server-only-stub.ts로 alias하고 test.env.SKIP_ENV_VALIDATION=1 추가 (db/client.ts, env.ts가 server-only를 쓰는데 테스트에서 그대로 두면 import 자체가 깨짐 — 이 패턴은 앞으로 server 모듈 테스트할 때 계속 씀). pnpm typecheck, pnpm lint, pnpm test 모두 통과함. 미완성: src/app/auth/callback/route.ts를 db/schema 직접 import로 짜서 pnpm test:guards의 boundaries.test.ts, scope-required.test.ts 두 개가 실패함 (app이 server/db를 직접 부르면 안 됨). src/server/auth/callback.ts를 새로 만들어 resolveLoginCallback(email, authUserId): Promise<{ok:true,destination:string}|{ok:false}>를 이미 작성해 둠 (staff 조회+active 확인+authUserId/lastLoginAt 갱신, scope-exempt 주석 있음, 이 함수 자체는 테스트 안 거쳤음). 다음 세션에서 바로 할 일: 1) route.ts를 고쳐서 db/staff import 지우고 resolveLoginCallback만 쓰게 바꾸기 (코드: code = searchParams.get('code') -> supabase.auth.exchangeCodeForSession(code) -> user 없으면 /login?error=inactive 리다이렉트 -> 있으면 resolveLoginCallback(user.email, user.id) 호출 -> ok:false면 supabase.auth.signOut() 후 /login?error=inactive -> ok:true면 destination으로 리다이렉트). 2) pnpm test:guards, pnpm test, pnpm typecheck, pnpm lint 재실행해서 다 통과하는지 확인 (pnpm verify:fast). 3) 전부 통과하면 git add, 작업 6 커밋 (feat(auth): Supabase 클라이언트, 세션, 로그인 액션, 콜백) 후 push. 4) state.mjs done 6 <커밋해시>. 5) 작업 7(create-admin 스크립트)로 진행. 참고: EXEMPT_DIRS(scope-required.test.ts)에 src/server/auth/는 이미 포함돼 있어 callback.ts, login.ts는 scope 가드 대상 아님 — scope-exempt 주석은 설계 문서와 맞추려고 그냥 달아둔 것.

## 막힌 것
- 없음

## 세션 기록
| 세션 | 시작 | 끝 | 끝난 이유 | 완료한 작업 |
|---|---|---|---|---|
| 1 | 2026-12-14 02:09 | 2026-12-14 02:17 | 한도 | 1, 2 |
| 2 | 2026-12-14 02:19 | 2026-12-14 02:24 | 한도 | 3 |
| 3 | 2026-12-14 02:30 | 2026-12-14 02:34 | 한도 | 4 |
| 4 | 2026-12-14 02:35 | 2026-12-14 02:38 | 한도 | 5 |
| 5 | 2026-12-14 02:41 | 2026-12-14 02:47 | 컨텍스트 한도 (약 149k/stop 140k) |  |
