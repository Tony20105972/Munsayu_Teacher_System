---
phase: 3
status: running
branch: phase-3/lessons
doc: docs/plan/phases/phase-3-lessons.md
session: 7
started: 2026-12-15 09:34
updated: 2026-12-15 12:35
---
# Phase 3 실행 상태

## 작업
- [x] 1. `/db-change`: class_weeks, lesson_records, assessments, assessment_results, assignments, assignment_status. 데이터 모델 문서 수정 | 확인: 적용, 되돌리기 | 커밋: d27e9e0
- [x] 2. analytics weekly, lib date + 테스트 | 확인: `pnpm test` | 커밋: 8a0b03e
- [x] 3. lessons 모듈 (listWeeks, ensureWeek, getWeekBoard, saveRecord) + 테스트 | 확인: `board.test.ts`, `scope.test.ts` | 커밋: 70a73ad
- [x] 4. assessments 모듈 + 테스트 | 확인: `score.test.ts` | 커밋: 05ef4e1
- [x] 5. assignments 모듈 + 테스트 | 확인: 단위 테스트 | 커밋: 4c1d1fe
- [x] 6. 상단 반, 주차 선택 + 자동 저장 상태 | 확인: `/ui-check` | 커밋: 9959966
- [x] 7. `/t/record/[weekId]` 뼈대 + `getWeekBoard` 데이터로 수업 정보 카드(주제, 설명, 함께 나눌 질문, 어휘 만점) | 확인: 렌더 확인 | 커밋: e0c222d
- [ ] 8. 학생 카드(출결 3택, 어휘 점수, 마감 과제 체크, 관찰 메모) + 자동 저장 연결, 결석 시 안내 문구 | 확인: 수동 확인
- [ ] 9. 독해·논술 '평가 추가' 열 | 확인: 수동 확인
- [ ] 10. 작업 7(옛 번호) 전체 `/ui-check` (390px, 시안 비교) | 확인: `/ui-check`
- [ ] 11. 과제 관리 화면 | 확인: `/ui-check`
- [ ] 12. 반과 학생 열, 서랍 그래프, 홈 카드 | 확인: `/ui-check`
- [ ] 13. e2e | 확인: `pnpm test:e2e`

## 지금 하던 일
- 작업 7 완료(커밋 e0c222d): /t/record, /t/record/[weekId] 뼈대 + 수업 정보 카드(주제/주제설명/함께나눌질문/어휘만점) 자동 저장 연결. 학생 카드(#recList)는 비워둠 — 다음은 작업 8: 학생 카드(출결 3택, 어휘 점수, 마감 과제 체크, 관찰 메모) + 자동 저장, 결석 시 안내 문구. getWeekBoard가 반환하는 board.students 배열 구조(src/server/lessons/queries.ts) 참고. saveRecord(attendance/memo), setScore(점수) 서버 함수 이미 있음, 과제 toggleStatus는 assignments 모듈 확인 필요.

## 막힌 것
- 없음

## 세션 기록
| 세션 | 시작 | 끝 | 끝난 이유 | 완료한 작업 |
|---|---|---|---|---|
| 1 | 2026-12-15 09:34 | 2026-12-15 11:24 | 막힘 |  |
| 2 | 2026-12-15 11:30 | 2026-12-15 11:49 | 한도 | 1, 2, 3 |
| 3 | 2026-12-15 11:53 | 2026-12-15 11:57 | 한도 | 4 |
| 4 | 2026-12-15 12:01 | 2026-12-15 12:05 | 한도 | 5 |
| 5 | 2026-12-15 12:09 | 2026-12-15 12:15 | 한도 |  |
| 6 | 2026-12-15 12:22 | 2026-12-15 12:28 | 한도 |  |
| 7 | 2026-12-15 12:31 | 2026-12-15 12:35 | 한도 | 7 |
