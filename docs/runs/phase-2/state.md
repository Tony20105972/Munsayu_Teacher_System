---
phase: 2
status: running
branch: phase-2/roster
doc: docs/plan/phases/phase-2-roster.md
session: 6
started: 2026-12-14 09:35
updated: 2026-12-14 10:37
---

# Phase 2 실행 상태

## 작업

- [x] 1. `/db-change`: classes, staff_class_assignments, students, enrollments, guardians, roster_imports | 확인: 적용, 되돌리기 | 커밋: cf58342
- [x] 2. scope의 classIds, classCondition, studentCondition + 테스트 | 확인: `scope.test.ts` | 커밋: 3a87893
- [x] 3. lib korean-name, phone + 테스트 | 확인: `pnpm test` | 커밋: d21f0d7
- [x] 4. roster 조회와 반, 학생, 보호자 액션 + audit | 확인: 단위 테스트 | 커밋: e6747f5, c1718da
- [x] 5. import parse, courses, slot, roster + 테스트 (`config.classdayImport`) | 확인: `courses.test.ts`, `slot.test.ts`, `roster.test.ts` | 커밋: 4a48237
- [ ] 6. import apply(반, 학생) + 테스트 | 확인: `apply.test.ts`
- [ ] 7. 관리자 화면 4개 | 확인: `/ui-check`
- [ ] 8. 강사 '반과 학생' 표와 서랍 | 확인: `/ui-check` (시안 비교, 숨긴 열은 의도한 차이로 기록)
- [ ] 9. seed, e2e | 확인: `pnpm db:seed`, `pnpm test:e2e`

## 지금 하던 일

- 작업 5 완료(parse/courses/slot/roster, 커밋 4a48237, 푸시됨). 다음은 작업 6: src/server/roster/import/apply.ts — applyCourses, applyRoster(scope, importId) + apply.test.ts(PGlite). 주의: 같은 파일 재반영 시 전부 '그대로', 파일에 없는 학생은 건드리지 않음, 퇴반은 end_date+status left, 끝나면 roster_imports.rows를 null로.

## 막힌 것

- 없음

## 세션 기록

| 세션 | 시작             | 끝               | 끝난 이유 | 완료한 작업 |
| ---- | ---------------- | ---------------- | --------- | ----------- |
| 1    | 2026-12-14 09:35 | 2026-12-14 09:46 | 한도      | 1           |
| 2    | 2026-12-14 09:48 | 2026-12-14 09:52 | 한도      | 2           |
| 3    | 2026-12-14 09:52 | 2026-12-14 10:00 | 한도      | 3           |
| 4    | 2026-12-14 10:13 | 2026-12-14 10:17 | 한도      |             |
| 5    | 2026-12-14 10:20 | 2026-12-14 10:26 | 한도      | 4           |
| 6    | 2026-12-14 10:29 | 2026-12-14 10:37 | 한도      | 5           |
