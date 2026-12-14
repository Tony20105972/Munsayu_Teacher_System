---
phase: 1
status: running
branch: phase-1/auth
doc: docs/plan/phases/phase-1-auth.md
session: 11
started: 2026-12-14 02:09
updated: 2026-12-14 03:24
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
- [ ] 9. 로그인 화면 (`/login`, 이메일 폼, `?error=inactive` 안내) | 확인: `pnpm verify:fast`, 캡처
- [ ] 10. 강사 셸 (`nav.ts`, `/t` 레이아웃: 사이드바, 상단 이름과 로그아웃, 홈 '담당 반이 아직 없습니다') | 확인: `/ui-check` (시안 왼쪽 메뉴와 비교)
- [ ] 11. 관리자 셸 (`/admin` 레이아웃, 메뉴: 지점은 본사만, 직원) + `not-found`, `error` | 확인: `pnpm verify:fast`, 캡처
- [ ] 12. 지점, 직원 화면 | 확인: `/ui-check`
- [ ] 13. e2e auth | 확인: `pnpm test:e2e`

## 지금 하던 일
- 작업 9 시작 전 조사만 완료, 코드 변경 없음. 확인한 내용: callback.ts/session.ts/login.ts/org/queries.ts/types.ts 구조 확인. src/components 디렉터리 아직 없음(새로 만들어야 함). docs/plan/phases/phase-1-auth.md 3절(화면 표) 확인: /login(누구나), /t(모든 직원, 이 Phase는 메뉴 '홈'만), /admin(hq_admin+branch_manager, 메뉴 '지점'(hq만)+'직원' — 단 /admin/branches,/admin/staff 실제 화면은 작업10). not-found/error는 문구만. 시안 docs/design/mockups/COSMO_강사페이지_시안.html의 .app/.side/.nav/.top/.steps 등 CSS 구조 확인(1~250줄), 나머지(250~885줄)는 미확인 — 다음 세션에서 홈 화면(.steps/.stat/.todo 부분)만 필요시 추가로 읽기. teacher-screens.md 1절(홈, Phase1 셸)과 AGENTS.md 공통 틀(메뉴 구성: 홈/수업:반과학생,수업기록,과제관리,원고와사진/리포트:주간피드백,내보내기와발송,월간리포트) 확인. tokens.css에 디자인 토큰 이미 있음. 다음 세션 할 일(조사 끝, 바로 구현): 1) src/app/login/page.tsx (문구: 이메일 입력 + requestMagicLink 액션, ?error=inactive 안내, GENERIC_MESSAGE 그대로 노출) 2) src/components/teacher/nav.ts(배열, 이 Phase는 홈 1개만) + src/app/(teacher)/t/layout.tsx(requireStaff, 시안 .side/.nav/.top을 CSS Module로, 상단 이름+로그아웃 버튼은 signOut 액션) + page.tsx(본문 '담당 반이 아직 없습니다') 3) src/components/admin/nav.ts + src/app/admin/layout.tsx(requireRole('hq_admin','branch_manager'), 메뉴 지점(hq만)/직원 — 전용 시안 없으니 teacher 셸과 같은 톤으로 간단히) 4) src/app/not-found.tsx, src/app/error.tsx (문구만) 5) pnpm verify:fast 6) pnpm screens로 /ui-check. 주의: admin/branches, admin/staff 페이지 자체는 작업10이라 아직 안 만듦 — nav 링크를 지금 넣을지는 구현 시작할 때 판단(만들지 않은 화면은 메뉴에 안 넣는 원칙과, 시안 표가 명시한 메뉴 구성이 충돌하니 일단 넣고 404 없게 자리만 비워두거나, task10과 묶어 처리).

- (2026-12-14 사용자 요청으로 작업 9를 셋으로 나눔) 위 메모의 '작업10'은 이제 **작업 12**(지점, 직원 화면). 이번 세션은 **작업 9 로그인 화면 하나만** 끝내고 커밋. 시안 HTML은 다시 읽지 않는다 (위 메모의 클래스 이름으로 충분)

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
