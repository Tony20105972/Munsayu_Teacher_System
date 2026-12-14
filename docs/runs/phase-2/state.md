---
phase: 2
status: running
branch: phase-2/roster
doc: docs/plan/phases/phase-2-roster.md
session: 5
started: 2026-12-14 09:35
updated: 2026-12-14 10:30
---

# Phase 2 실행 상태

## 작업

- [x] 1. `/db-change`: classes, staff_class_assignments, students, enrollments, guardians, roster_imports | 확인: 적용, 되돌리기 | 커밋: cf58342
- [x] 2. scope의 classIds, classCondition, studentCondition + 테스트 | 확인: `scope.test.ts` | 커밋: 3a87893
- [x] 3. lib korean-name, phone + 테스트 | 확인: `pnpm test` | 커밋: d21f0d7
- [x] 4. roster 조회와 반, 학생, 보호자 액션 + audit | 확인: 단위 테스트 | 커밋: e6747f5, c1718da
- [ ] 5. import parse, courses, slot, roster + 테스트 (`config.classdayImport`) | 확인: `courses.test.ts`, `slot.test.ts`, `roster.test.ts`
- [ ] 6. import apply(반, 학생) + 테스트 | 확인: `apply.test.ts`
- [ ] 7. 관리자 화면 4개 | 확인: `/ui-check`
- [ ] 8. 강사 '반과 학생' 표와 서랍 | 확인: `/ui-check` (시안 비교, 숨긴 열은 의도한 차이로 기록)
- [ ] 9. seed, e2e | 확인: `pnpm db:seed`, `pnpm test:e2e`

## 지금 하던 일

- 작업4 끝. `exportRoster(scope, classId?, db?)` 추가(`src/server/roster/actions.ts`): hq/branch_manager만, teacher는 404. enrollments(종료 안 됨) 기준으로 한 줄 = 한 학생의 한 반, branch scope는 classes.branchId로 거름, classId 주면 `assertClass` 후 그 반만. 열: 학생명/학년/학교/반/상태(재원·휴원·퇴원 라벨)/보호자명/관계/휴대폰(formatPhone). `exceljs`로 버퍼 생성, audit `roster.export` 기록(새 액션, `src/server/audit/actions.ts`에 추가). 테스트 3개 추가(teacher 거부, 본사 전체, 지점장 범위). exceljs의 `workbook.xlsx.load()` 타입이 Node Buffer와 안 맞아 테스트에서 `as unknown as ExcelJS.Buffer` 캐스팅 필요했음(exceljs 타입 선언 이슈, 알려진 것). `pnpm verify:fast` 전체 통과. 커밋 c1718da, 푸시 전. 다음 세션: 작업 5(클래스데이 가져오기 parse/courses/slot/roster) 시작 — `docs/plan/phases/phase-2-roster.md` 71~82행, `config/cosmo/classday-import.json` 먼저 읽기.

## 막힌 것

- 없음

## 세션 기록

| 세션 | 시작             | 끝               | 끝난 이유 | 완료한 작업 |
| ---- | ---------------- | ---------------- | --------- | ----------- |
| 1    | 2026-12-14 09:35 | 2026-12-14 09:46 | 한도      | 1           |
| 2    | 2026-12-14 09:48 | 2026-12-14 09:52 | 한도      | 2           |
| 3    | 2026-12-14 09:52 | 2026-12-14 10:00 | 한도      | 3           |
| 4    | 2026-12-14 10:13 | 2026-12-14 10:17 | 한도      |             |
| 5    | 2026-12-14 10:20 |                  |           |             |
