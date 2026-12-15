---
phase: 3
status: running
branch: phase-3/lessons
doc: docs/plan/phases/phase-3-lessons.md
session: 4
started: 2026-12-15 09:34
updated: 2026-12-15 12:05
---
# Phase 3 실행 상태

## 작업
- [x] 1. `/db-change`: class_weeks, lesson_records, assessments, assessment_results, assignments, assignment_status. 데이터 모델 문서 수정 | 확인: 적용, 되돌리기 | 커밋: d27e9e0
- [x] 2. analytics weekly, lib date + 테스트 | 확인: `pnpm test` | 커밋: 8a0b03e
- [x] 3. lessons 모듈 (listWeeks, ensureWeek, getWeekBoard, saveRecord) + 테스트 | 확인: `board.test.ts`, `scope.test.ts` | 커밋: 70a73ad
- [x] 4. assessments 모듈 + 테스트 | 확인: `score.test.ts` | 커밋: 05ef4e1
- [x] 5. assignments 모듈 + 테스트 | 확인: 단위 테스트 | 커밋: 4c1d1fe
- [~] 6. 상단 반, 주차 선택 + 자동 저장 상태 | 확인: `/ui-check`
- [ ] 7. 수업 기록 화면 | 확인: `/ui-check` (390px, 시안 비교)
- [ ] 8. 과제 관리 화면 | 확인: `/ui-check`
- [ ] 9. 반과 학생 열, 서랍 그래프, 홈 카드 | 확인: `/ui-check`
- [ ] 10. e2e | 확인: `pnpm test:e2e`

## 지금 하던 일
- 작업 5(assignments 모듈: createAssignment/updateAssignment/archiveAssignment/listAssigned/listDue/toggleStatus/completionRate) 완료·커밋·푸시함(4c1d1fe). 다음은 작업 6: 상단 반/주차 선택 UI + 자동 저장 상태 표시. docs/plan/phases/phase-3-lessons.md 4절(화면)과 '자동 저장' 절 참고. 아직 코드 변경 없음, 작업 6은 새로 시작.

## 막힌 것
- 없음

## 세션 기록
| 세션 | 시작 | 끝 | 끝난 이유 | 완료한 작업 |
|---|---|---|---|---|
| 1 | 2026-12-15 09:34 | 2026-12-15 11:24 | 막힘 |  |
| 2 | 2026-12-15 11:30 | 2026-12-15 11:49 | 한도 | 1, 2, 3 |
| 3 | 2026-12-15 11:53 | 2026-12-15 11:57 | 한도 | 4 |
| 4 | 2026-12-15 12:01 | 2026-12-15 12:05 | 한도 | 5 |
