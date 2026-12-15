---
phase: 2
status: blocked
branch: phase-2/roster
doc: docs/plan/phases/phase-2-roster.md
session: 9
started: 2026-12-14 09:35
updated: 2026-12-15 06:29
---
# Phase 2 실행 상태

## 작업
- [x] 1. `/db-change`: classes, staff_class_assignments, students, enrollments, guardians, roster_imports | 확인: 적용, 되돌리기 | 커밋: cf58342
- [x] 2. scope의 classIds, classCondition, studentCondition + 테스트 | 확인: `scope.test.ts` | 커밋: 3a87893
- [x] 3. lib korean-name, phone + 테스트 | 확인: `pnpm test` | 커밋: d21f0d7
- [x] 4. roster 조회와 반, 학생, 보호자 액션 + audit | 확인: 단위 테스트 | 커밋: e6747f5, c1718da
- [x] 5. import parse, courses, slot, roster + 테스트 (`config.classdayImport`) | 확인: `courses.test.ts`, `slot.test.ts`, `roster.test.ts` | 커밋: 4a48237
- [x] 6. import apply(반, 학생) + 테스트 | 확인: `apply.test.ts` | 커밋: 79b2679
- [ ] 7. 관리자 화면 4개 | 확인: `/ui-check`
- [ ] 8. 강사 '반과 학생' 표와 서랍 | 확인: `/ui-check` (시안 비교, 숨긴 열은 의도한 차이로 기록)
- [ ] 9. seed, e2e | 확인: `pnpm db:seed`, `pnpm test:e2e`

## 지금 하던 일
- 작업7 A) src/server/roster/import/preview.ts, preview.test.ts 완료(커밋 a5e7da3, verify:fast 통과): previewCourses/previewRoster/confirmRosterSlot/cancelImport/getImportPreview 구현. 다음: B) /admin/classes(page+[id]+actions, listClasses/createClass/updateClass/archiveClass/assignTeachers 이미 있음) C) /admin/students(page+[id]+actions, givenName+withJosa 미리보기, upsertGuardian/moveEnrollment, getGuardians 쿼리 없으면 추가) D) /admin/roster-export/route.ts(GET, exportRoster 이미 있음) E) /admin/roster-import(page+[id]+actions, preview.ts 함수 사용: uploadCoursesAction=previewCourses, uploadRosterAction=previewRoster, confirmSlotAction=confirmRosterSlot, applyImportAction=applyCourses/applyRoster, cancelImportAction=cancelImport. getImportPreview로 [id] 화면 데이터) F) src/components/admin/nav.ts에 반/학생/명단 올리기 추가. 패턴은 admin/branches, admin/staff 그대로(admin-table.module.css, requireRole→scopeFor→try/catch error redirect). 탭/경고 박스 스타일이 필요하면 admin-table.module.css에 최소 추가. pnpm verify:fast 통과 후 작업 단위(B~F)로 각각 커밋+푸시.

## 막힌 것
- 두 세션 연속 완료한 작업 없음 (작업 7): 작업을 쪼개거나 읽는 양을 줄여야 함. 사람이 확인 후 `state.mjs unblock`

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
