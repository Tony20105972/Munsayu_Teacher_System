---
phase: 2
status: running
branch: phase-2/roster
doc: docs/plan/phases/phase-2-roster.md
session: 3
started: 2026-12-14 09:35
updated: 2026-12-14 10:00
---
# Phase 2 실행 상태

## 작업
- [x] 1. `/db-change`: classes, staff_class_assignments, students, enrollments, guardians, roster_imports | 확인: 적용, 되돌리기 | 커밋: cf58342
- [x] 2. scope의 classIds, classCondition, studentCondition + 테스트 | 확인: `scope.test.ts` | 커밋: 3a87893
- [x] 3. lib korean-name, phone + 테스트 | 확인: `pnpm test` | 커밋: d21f0d7
- [~] 4. roster 조회와 반, 학생, 보호자 액션 + audit | 확인: 단위 테스트
- [ ] 5. import parse, courses, slot, roster + 테스트 (`config.classdayImport`) | 확인: `courses.test.ts`, `slot.test.ts`, `roster.test.ts`
- [ ] 6. import apply(반, 학생) + 테스트 | 확인: `apply.test.ts`
- [ ] 7. 관리자 화면 4개 | 확인: `/ui-check`
- [ ] 8. 강사 '반과 학생' 표와 서랍 | 확인: `/ui-check` (시안 비교, 숨긴 열은 의도한 차이로 기록)
- [ ] 9. seed, e2e | 확인: `pnpm db:seed`, `pnpm test:e2e`

## 지금 하던 일
- 작업4 진행 중: roster queries.ts(listClasses, listStudents, getStudent)와 actions.ts(createClass/updateClass/archiveClass/assignTeachers/updateStudent/upsertGuardian/moveEnrollment) 작성, audit actions에 class.*/student.update/guardian.upsert/enrollment.move/roster.import_apply 추가 (커밋 2226e77). 아직 단위 테스트 없음 — 다음 세션에서 pnpm verify:fast로 typecheck/lint 먼저 확인하고 src/server/roster/*.test.ts (org 모듈의 PGlite 테스트 패턴 참고) 작성할 것. exportRoster(xlsx)는 아직 손대지 않음.

## 막힌 것
- 없음

## 세션 기록
| 세션 | 시작 | 끝 | 끝난 이유 | 완료한 작업 |
|---|---|---|---|---|
| 1 | 2026-12-14 09:35 | 2026-12-14 09:46 | 한도 | 1 |
| 2 | 2026-12-14 09:48 | 2026-12-14 09:52 | 한도 | 2 |
| 3 | 2026-12-14 09:52 | 2026-12-14 10:00 | 한도 | 3 |
