---
phase: 2
status: blocked
branch: phase-2/roster
doc: docs/plan/phases/phase-2-roster.md
session: 17
started: 2026-12-14 09:35
updated: 2026-12-15 07:36
---
# Phase 2 실행 상태

## 작업
- [x] 1. `/db-change`: classes, staff_class_assignments, students, enrollments, guardians, roster_imports | 확인: 적용, 되돌리기 | 커밋: cf58342
- [x] 2. scope의 classIds, classCondition, studentCondition + 테스트 | 확인: `scope.test.ts` | 커밋: 3a87893
- [x] 3. lib korean-name, phone + 테스트 | 확인: `pnpm test` | 커밋: d21f0d7
- [x] 4. roster 조회와 반, 학생, 보호자 액션 + audit | 확인: 단위 테스트 | 커밋: e6747f5, c1718da
- [x] 5. import parse, courses, slot, roster + 테스트 (`config.classdayImport`) | 확인: `courses.test.ts`, `slot.test.ts`, `roster.test.ts` | 커밋: 4a48237
- [x] 6. import apply(반, 학생) + 테스트 | 확인: `apply.test.ts` | 커밋: 79b2679
- [x] 7. 관리자 화면 공통 준비(A) | 확인: - | 커밋: a5e7da3
- [x] 8. `queries.ts`에 추가한 쿼리 5개 테스트 (`queries.test.ts`) | 확인: `pnpm verify:fast` | 커밋: 86bb6af
- [x] 9. `/admin/classes` (목록, 상세, 담당 강사 지정) | 확인: `/ui-check` | 커밋: 4b618da
- [x] 10. `/admin/students` | 확인: `/ui-check` | 커밋: 541f89c
- [x] 11. `/admin/roster-export` + 관리자 메뉴(`nav.ts`) | 확인: `pnpm verify:fast` | 커밋: 6bda8a5
- [x] 12. `/admin/roster-import` | 확인: `/ui-check` | 커밋: 941aa33
- [x] 13. 강사 '반과 학생' 표와 서랍 | 확인: `/ui-check` (시안 비교, 숨긴 열은 의도한 차이로 기록) | 커밋: 0046048
- [ ] 14. seed, e2e | 확인: `pnpm db:seed`, `pnpm test:e2e`

## 지금 하던 일
- 작업 14 확인: pnpm verify:fast 통과, pnpm db:seed 통과(멱등 확인, 반4/학생8 추가). pnpm test:e2e는 auth.spec.ts/roster.spec.ts 모두 Mailpit에서 로그인 메일을 못 찾아 실패 -- Docker/Supabase local을 이 세션에서 새로 시작(원래 꺼져 있었음, open -a Docker + npx supabase start)했는데, 재시작 후 GoTrue(supabase_auth) 컨테이너 로그에 /otp 요청 자체가 안 찍힘(docker logs supabase_auth_Munsayu_Teacher_System --since 10m 확인). 로그인 라우트가 보여주는 '로그인 링크를 보냈습니다' 문구는 이메일 열거 방지용 고정 문구라 실제 발송 성공을 보장 안 함. roster.spec.ts 자체 코드(파일 선택/반영/취소, app.students 쿼리)는 의심되는 지점 아님 -- 같은 실패가 기존 auth.spec.ts에도 그대로 남. 다음 세션: 1) next dev 서버가 재시작된 Supabase 컨테이너를 보고 있는지(SUPABASE_URL/키, .env.local) 확인, 2) 안 되면 pnpm dev 프로세스를 완전히 죽이고 새로 띄운 뒤 pnpm test:e2e 재시도, 3) 그래도 /otp가 GoTrue에 안 찍히면 로그인 API 라우트(action.ts 등)에서 signInWithOtp 호출 자체가 실패하는지 서버 콘솔로 확인. 코드 변경 없음(세션 내내 조사만).

## 막힌 것
- 두 세션 연속 완료한 작업 없음 (작업 14): 작업을 쪼개거나 읽는 양을 줄여야 함. 사람이 확인 후 `state.mjs unblock`

## 세션 기록
| 세션 | 시작 | 끝 | 끝난 이유 | 완료한 작업 |
|---|---|---|---|---|
| 1 | 2026-12-14 09:35 | 2026-12-14 09:46 | 한도 | 1 |
| 2 | 2026-12-14 09:48 | 2026-12-14 09:52 | 한도 | 2 |
| 3 | 2026-12-14 09:52 | 2026-12-14 10:00 | 한도 | 3 |
| 4 | 2026-12-14 10:13 | 2026-12-14 10:17 | 한도 |  |
| 5 | 2026-12-14 10:20 | 2026-12-14 10:26 | 한도 | 4 |
| 6 | 2026-12-14 10:29 | 2026-12-14 10:37 | 한도 | 5 |
| 7 | 2026-12-14 10:42 | 2026-12-15 02:07 | 한도 | 6 |
| 8 | 2026-12-15 02:08 | 2026-12-15 02:13 | 한도 |  |
| 9 | 2026-12-15 06:25 | 2026-12-15 06:29 | 한도 |  |
| 10 | 2026-12-15 06:30 | 2026-12-15 06:37 | 한도 | 7(사람이 쪼갬 지시, 재배치) |
| 11 | 2026-12-15 06:38 | 2026-12-15 06:44 | 한도 | 8 |
| 12 | 2026-12-15 06:45 | 2026-12-15 06:50 | 한도 | 9 |
| 13 | 2026-12-15 06:52 | 2026-12-15 06:57 | 한도 | 10, 11 |
| 14 | 2026-12-15 07:02 | 2026-12-15 07:16 | 한도 |  |
| 15 | 2026-12-15 07:17 | 2026-12-15 07:23 | 한도 | 12, 13 |
| 16 | 2026-12-15 07:24 | 2026-12-15 07:31 | 한도 |  |
| 17 | 2026-12-15 07:32 | 2026-12-15 07:36 | 한도 |  |
