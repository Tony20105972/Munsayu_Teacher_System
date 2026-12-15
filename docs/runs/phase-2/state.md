---
phase: 2
status: running
branch: phase-2/roster
doc: docs/plan/phases/phase-2-roster.md
session: 8
started: 2026-12-14 09:35
updated: 2026-12-15 02:13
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
- 작업7 시도: 배경 에이전트(fork)에 위임했으나 실행 안 됨(tool_uses:0, 커밋 없음) - 재시도 필요. 설계는 확정됨, 아래 그대로 구현만 하면 됨:
A) src/server/roster/import/preview.ts 신설: previewCourses(scope,{fileName,buffer},db?) - parseSheet(config.classdayImport.courses) → readCourses → 기존 CourseExisting 조회(applyCourses와 동일 방식) → classifyCourses → rosterImports insert(kind courses, rows=CourseItem[], status preview) → {importId, classification, warnings(같은 name 다른 classdayLabel)}. previewRoster(scope,{fileName,buffer,branchId?}) - slotFromFileName 시도; 찾으면 readRoster+classifyRoster 후 즉시 rows저장; 못찾으면 mapping:{parsedRows} 임시저장 courseSlot:null rows:null, {needsSlot:true}. confirmRosterSlot(scope,importId,slot) - mapping.parsedRows로 readRoster+classify, rows저장, mapping null, courseSlot 저장. cancelImport. getImportPreview(scope,importId) - DB 최신 상태로 classification 재계산해서 반환(캐시 금지), needsSlot 케이스 포함. hq(scope.kind=all)는 branchId 파라미터 필수. preview.test.ts(PGlite)로 커버.
B) /admin/classes: page.tsx(목록+추가폼), [id]/page.tsx(수정+보관+담당강사 체크박스 assignTeachers), actions.ts. listClasses/createClass/updateClass/archiveClass/assignTeachers 이미 있음(src/server/roster/queries.ts, actions.ts).
C) /admin/students: page.tsx(classId/status 필터, listStudents), [id]/page.tsx(givenName+withJosa미리보기, grade/school/status 수정 updateStudent, 보호자 upsertGuardian - getGuardians 쿼리 없으면 추가, 반이동 moveEnrollment), actions.ts.
D) /admin/roster-export/route.ts: GET, requireRole(hq_admin,branch_manager), exportRoster(scope, classId?), xlsx Response.
E) /admin/roster-import: page.tsx(탭2개 파일업로드, JS없이), [id]/page.tsx(needsSlot이면 슬롯확인폼 confirmSlotAction, 아니면 추가/변경/그대로/오류 탭+경고+반영applyImportAction/취소cancelImportAction - 오류 있어도 반영 가능), actions.ts(uploadCoursesAction/uploadRosterAction/confirmSlotAction/applyImportAction/cancelImportAction).
F) src/components/admin/nav.ts에 반/학생/명단 올리기 추가(hq_admin,branch_manager).
기존 패턴 참고: admin/branches, admin/staff (page+[id]+actions.ts, admin-table.module.css 스타일, requireRole→scopeFor→try/catch error redirect 패턴). pnpm verify:fast 통과 후 작업 단위로 커밋+푸시. docs/progress.md, state.md 갱신. /t/students(작업8), seed/e2e(작업9)는 손대지 않음.

## 막힌 것
- 없음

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
