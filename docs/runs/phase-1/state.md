---
phase: 1
status: running
branch: phase-1/auth
doc: docs/plan/phases/phase-1-auth.md
session: 15
started: 2026-12-14 02:09
updated: 2026-12-14 05:13
---
# Phase 1 실행 상태

## 작업
- [x] 1. 로컬 Supabase: `pnpm add -D supabase --allow-build=supabase`(`pnpm-workspace.yaml`의 `onlyBuiltDependencies`에 들어감), `pnpm exec supabase init` → `supabase/config.toml` 커밋 | 확인: `pnpm exec supabase start` 후 `status`, CI '빌드, e2e'에서 로컬 Supabase가 뜸
- [x] 2. `/db-change`: branches, staff, audit_logs (+down) | 확인: 마이그레이션 적용, 되돌리기
- [x] 3. auth/types, scope + 테스트 | 확인: `scope.test.ts` | 커밋: f6d975b
- [x] 4. audit 모듈 + actions 목록 | 확인: 단위 테스트 | 커밋: 1bdde8c
- [x] 5. config 스키마와 로더 + 테스트 | 확인: `index.test.ts` | 커밋: ca53cd8
- [x] 6. Supabase 클라이언트(server, middleware), session, login 액션, callback | 확인: `login.test.ts` | 커밋: 2fdaf90
- [x] 7. create-admin 스크립트 | 확인: 로컬에서 본사 계정 생성 | 커밋: d8447fe
- [x] 8. org 조회와 액션 + 테스트 | 확인: `actions.test.ts` | 커밋: a4039f7
- [x] 9. 로그인 화면 (`/login`, 이메일 폼, `?error=inactive` 안내) | 확인: `pnpm verify:fast`, 캡처 | 커밋: 367e6a5
- [x] 10. 강사 셸 (`nav.ts`, `/t` 레이아웃: 사이드바, 상단 이름과 로그아웃, 홈 '담당 반이 아직 없습니다') | 확인: `/ui-check` (시안 왼쪽 메뉴와 비교, ui-check는 로그인 도우미 없어 보류) | 커밋: 87eb5d7
- [x] 11. 관리자 셸 (`/admin` 레이아웃, 메뉴: 지점은 본사만, 직원) + `not-found`, `error` | 확인: `pnpm verify:fast`, 캡처(비로그인 307만 확인, 시드 없어 보류) | 커밋: ff4c749
- [x] 12. 지점, 직원 화면 | 확인: `/ui-check` | 커밋: 941ed85
- [~] 13. e2e auth | 확인: `pnpm test:e2e`

## 지금 하던 일
- 작업 13 (e2e auth) 조사 완료, 코드는 아직 없음. 다음 세션 구현 계획:
1. Mailpit: supabase status의 MAILPIT_URL=http://127.0.0.1:54324 확인됨(local_smtp, config.jsonc). API: GET /api/v1/messages (목록), 메일 본문에서 /auth/v1/verify 링크 추출해서 page.goto.
2. 로그인 흐름: /login 폼 제출(requestMagicLink) -> sent=1 -> 메일의 verify 링크 열면 Supabase가 /auth/callback?code=...로 리다이렉트 -> route.ts가 exchangeCodeForSession -> resolveLoginCallback(email, authUserId)이 staff.email로 매칭, destination: teacher->'/t', branch_manager/hq_admin->'/admin'. requireRole은 역할 안 맞으면 notFound()(404) - 강사가 /admin 가면 이것.
3. 역할 매칭은 email만 봄(authUserId는 로그인 성공 후 채워짐) -> auth 계정 사전 생성 불필요, staff 테이블에 email/name/role/branchId만 직접 넣으면 됨(OTP가 Supabase auth user 자동 생성).
4. 세팅 방법: tests/e2e 전용 global setup에서 실제 DATABASE_URL(.env.local, dotenv)로 drizzle/postgres-js 연결해 branches 1개 + staff 3명(hq_admin, branch_manager, teacher, 이메일 예 e2e-*@cosmo.test) upsert, afterAll에서 삭제. PGlite 아님(실제 dev DB, next dev가 그걸 씀).
5. 만들 파일: tests/e2e/helpers/login.ts(loginAs(page,email): 폼 제출 -> Mailpit에서 최신 메일 찾기 -> 링크 추출 -> goto), tests/e2e/helpers/seed.ts 또는 global-setup.ts(drizzle insert/delete), tests/e2e/auth.spec.ts(역할별 메뉴 보임, 강사가 /admin 가면 404 확인), playwright.config.ts에 globalSetup/globalTeardown 등록.
6. 우회 로그인 코드 금지 규칙은 로그인 메커니즘 자체에만 적용 - DB 시드(seed)는 허용(단위 테스트와 동일 패턴).
7. 끝나면 docs/progress.md에 기록, pnpm test:e2e 통과 확인, state.mjs done 13, 그 다음 /phase-close(완료 기준: 역할 3종 로그인 메뉴, 강사 /admin 404, 비활성 계정 로그인 불가, 역할변경/비활성 audit_logs 기록 — 이건 이미 단위테스트로 확인됨).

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
| 6 | 2026-12-14 02:48 | 2026-12-14 02:53 | 작업 완료 | 6, 7 |
| 7 | 2026-12-14 03:08 | 2026-12-14 03:14 | 한도 | 8 |
| 8 | 2026-12-14 03:16 | 2026-12-14 03:17 | 한도 |  |
| 9 | 2026-12-14 03:17 | 2026-12-14 03:19 | 한도 |  |
| 10 | 2026-12-14 03:21 | 2026-12-14 03:22 | 한도 |  |
| 11 | 2026-12-14 03:22 | 2026-12-14 03:24 | 한도 |  |
| 12 | 2026-12-14 04:39 | 2026-12-14 04:44 | 작업 완료 | 9 |
| 13 | 2026-12-14 04:45 | 2026-12-14 04:50 | 한도 |  |
| 14 | 2026-12-14 04:52 | 2026-12-14 04:57 | 한도 | 10, 11 |
| 15 | 2026-12-14 04:59 | 2026-12-14 05:13 | 한도 | 12 |
