---
phase: 2
status: running
branch: phase-2/roster
doc: docs/plan/phases/phase-2-roster.md
session: 13
started: 2026-12-14 09:35
updated: 2026-12-15 06:57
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
- [ ] 12. `/admin/roster-import` | 확인: `/ui-check`
- [ ] 13. 강사 '반과 학생' 표와 서랍 | 확인: `/ui-check` (시안 비교, 숨긴 열은 의도한 차이로 기록)
- [ ] 14. seed, e2e | 확인: `pnpm db:seed`, `pnpm test:e2e`

## 지금 하던 일
- 작업 11(/admin/roster-export + nav.ts 반/학생) 완료, verify:fast 통과, 커밋 486ba20까지 푸시됨. 다음은 작업 12 /admin/roster-import: 탭 2개(반/학생 가져오기), 파일 업로드 → (학생명부는)시간대 확인 → 미리보기(추가/변경/그대로/오류, 같은 반 다른 표기 경고) → 반영. 기존 import 모듈(parse/courses/slot/roster/apply, preview.ts)은 이미 구현됨(작업 5,6) — 화면만 새로 만들면 됨. nav.ts에 '명단 올리기' 항목도 이때 추가. 확인은 /ui-check(전용 시안 없음, 작업 9-11과 같은 패턴으로 비로그인 307만 확인 예정).

## 막힌 것
(없음)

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
