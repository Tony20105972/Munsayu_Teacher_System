---
phase: 1
status: running
branch: phase-1/auth
doc: docs/plan/phases/phase-1-auth.md
session: 4
started: 2026-12-14 02:09
updated: 2026-12-14 02:40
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
- 작업 6 설계 조사 완료, 코드 아직 안 씀. 사용자가 Supabase Auth(ADR 0006) 유지 확인함 — Clerk 등으로 바꾸지 않음. 다음 세션에서 바로 쓸 설계:
1) src/server/supabase/server.ts: createClient() = createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {cookies:{getAll, setAll}}) — cookies()는 next/headers, await 필요. get/set/remove는 deprecated, getAll/setAll만 쓴다.
2) src/proxy.ts (주의: middleware.ts 아님, Next 16에서 middleware deprecated→proxy로 개명, export function proxy(request), config.matcher). /t, /admin 경로에서 supabase.auth.getUser() 확인, 없으면 /login 리다이렉트. request.cookies/response.cookies로 setAll 구현.
3) src/server/auth/session.ts: getCurrentStaff = react cache(), createClient()로 user.email 가져와 staff 테이블 조회(eq, toLowerCase), active 아니면 null. requireStaff → redirect('/login'). requireRole(...roles) → notFound().
4) src/server/auth/login.ts: 'use server' 디렉티브. 테스트 가능하게 핵심 로직을 분리: requestMagicLinkFor(email, {db, signInWithOtp}) 내보내고, requestMagicLink(formData)는 실제 db/supabase로 이 함수를 호출하는 얇은 래퍼. 미등록/비활성 이메일도 같은 문구 반환하고 signInWithOtp 호출 안 함 (// scope-exempt: 로그인 전). signOut()은 supabase.auth.signOut() 후 redirect('/login').
5) src/app/auth/callback/route.ts: GET, searchParams.code로 exchangeCodeForSession, 이메일로 staff 조회, 없거나 비활성→signOut 후 /login?error=inactive, 있으면 authUserId 채우고 lastLoginAt 갱신, role별로 /t 또는 /admin 리다이렉트.
6) env.ts에 APP_URL 추가 (.env.example에도), login.ts의 emailRedirectTo에 씀.
7) login.test.ts: requestMagicLinkFor를 직접 테스트, db와 signInWithOtp를 모킹한 객체로 주입 (PGlite 안 씀).
참고 문서 읽음: node_modules/next/dist/docs/app/api-reference/file-conventions/proxy.md, .../functions/cookies.md, .../guides/server-actions.md, @supabase/ssr dist/module/*.d.ts.

## 막힌 것
- 없음

## 세션 기록
| 세션 | 시작 | 끝 | 끝난 이유 | 완료한 작업 |
|---|---|---|---|---|
| 1 | 2026-12-14 02:09 | 2026-12-14 02:17 | 한도 | 1, 2 |
| 2 | 2026-12-14 02:19 | 2026-12-14 02:24 | 한도 | 3 |
| 3 | 2026-12-14 02:30 | 2026-12-14 02:34 | 한도 | 4 |
| 4 | 2026-12-14 02:35 | 2026-12-14 02:38 | 한도 | 5 |
