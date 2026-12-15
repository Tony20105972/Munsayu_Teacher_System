---
phase: 2
status: running
branch: phase-2/roster
doc: docs/plan/phases/phase-2-roster.md
session: 18
started: 2026-12-14 09:35
updated: 2026-12-15 08:12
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
- [x] 14. seed, e2e | 확인: `pnpm db:seed`, `pnpm test:e2e` | 커밋: 921aae9

## 지금 하던 일
- 작업 14 완료 후 추가로: scope-auditor가 찾은 assignTeachers 지점 경계 검증 누락 수정(커밋 13fa4a1), pii-auditor가 찾은 roster_imports.mapping PII 주석 누락 수정(커밋 3ca9487). spec-checker가 여러 사양 불일치 발견: (1)requiredColumns가 실제 import 경로(preview.ts previewCourses/previewRoster)에 안 넘어가 머리글 검증이 동작 안 함 → 방금 수정(아직 커밋 안 됨), (2)scripts/seed.ts에 localhost 가드, 강사 반 배정(예비6 논리반 토 10:00) 없음 → 방금 추가(아직 커밋 안 됨, DB에서 동작 확인했으나 확인용 임시 파일 scripts/_check-assign.mjs를 지워야 함, 아직 삭제 못 함-다음 세션에서 먼저 지울 것), (3)/admin/students에 반/상태 필터 없음, (4)호칭용 이름 옆 josa 미리보기 없음, (5)e2e에 담당 반 학생 수 확인 없음, (6)courseWarnings 로직이 설계 의도와 다름 — 이 (3)~(6)은 아직 손 안 댐. 다음 세션: 1) scripts/_check-assign.mjs 삭제 2) preview.ts+seed.ts 수정 pnpm verify로 재확인 후 커밋 3) (3)~(6) 중 고칠 것/백로그로 남길 것 판단 4) 완료되면 /phase-close 나머지(보고서, PR)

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
| 9 | 2026-12-15 06:25 | 2026-12-15 06:29 | 한도 |  |
| 10 | 2026-12-15 06:30 | 2026-12-15 06:37 | 한도 | 7(사람이 쪼갬 지시, 재배치) |
| 11 | 2026-12-15 06:38 | 2026-12-15 06:44 | 한도 | 8 |
| 12 | 2026-12-15 06:45 | 2026-12-15 06:50 | 한도 | 9 |
| 13 | 2026-12-15 06:52 | 2026-12-15 06:57 | 한도 | 10, 11 |
| 14 | 2026-12-15 07:02 | 2026-12-15 07:16 | 한도 |  |
| 15 | 2026-12-15 07:17 | 2026-12-15 07:23 | 한도 | 12, 13 |
| 16 | 2026-12-15 07:24 | 2026-12-15 07:31 | 한도 |  |
| 17 | 2026-12-15 07:32 | 2026-12-15 07:36 | 한도 | 14 |
| 18 | 2026-12-15 08:00 | 2026-12-15 08:12 | 한도 |  |
