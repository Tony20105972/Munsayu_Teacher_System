---
phase: 2
status: running
branch: phase-2/roster
doc: docs/plan/phases/phase-2-roster.md
session: 10
started: 2026-12-14 09:35
updated: 2026-12-15 06:37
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
- [ ] 8. `queries.ts`에 추가한 쿼리 5개 테스트 (`queries.test.ts`) | 확인: `pnpm verify:fast`
- [ ] 9. `/admin/classes` (목록, 상세, 담당 강사 지정) | 확인: `/ui-check`
- [ ] 10. `/admin/students` | 확인: `/ui-check`
- [ ] 11. `/admin/roster-export` + 관리자 메뉴(`nav.ts`) | 확인: `pnpm verify:fast`
- [ ] 12. `/admin/roster-import` | 확인: `/ui-check`
- [ ] 13. 강사 '반과 학생' 표와 서랍 | 확인: `/ui-check` (시안 비교, 숨긴 열은 의도한 차이로 기록)
- [ ] 14. seed, e2e | 확인: `pnpm db:seed`, `pnpm test:e2e`

## 지금 하던 일

- 작업 7을 7~14로 쪼갰고(사람 확인 후), unblock 완료. 다음 세션은 작업 8부터: src/server/roster/queries.ts의 getClass, listClassTeacherIds, listBranchTeachers, getGuardians, getStudentEnrollment에 대한 테스트를 queries.test.ts에 작성하고 pnpm verify:fast 먼저 돌릴 것. 그 다음 B~F(admin 화면 4개, nav.ts) 순서대로.

## 막힌 것

(없음)

## 세션 기록

| 세션 | 시작             | 끝               | 끝난 이유 | 완료한 작업                 |
| ---- | ---------------- | ---------------- | --------- | --------------------------- |
| 1    | 2026-12-14 09:35 | 2026-12-14 09:46 | 한도      | 1                           |
| 2    | 2026-12-14 09:48 | 2026-12-14 09:52 | 한도      | 2                           |
| 3    | 2026-12-14 09:52 | 2026-12-14 10:00 | 한도      | 3                           |
| 4    | 2026-12-14 10:13 | 2026-12-14 10:17 | 한도      |                             |
| 5    | 2026-12-14 10:20 | 2026-12-14 10:26 | 한도      | 4                           |
| 6    | 2026-12-14 10:29 | 2026-12-14 10:37 | 한도      | 5                           |
| 7    | 2026-12-14 10:42 | 2026-12-15 02:07 | 한도      | 6                           |
| 8    | 2026-12-15 02:08 | 2026-12-15 02:13 | 한도      |                             |
| 9    | 2026-12-15 06:25 | 2026-12-15 06:29 | 한도      |                             |
| 10   | 2026-12-15 06:30 | 2026-12-15 06:37 | 한도      | 7(사람이 쪼갬 지시, 재배치) |
