---
phase: 3
status: blocked
branch: phase-3/lessons
doc: docs/plan/phases/phase-3-lessons.md
session: 11
started: 2026-12-15 09:34
updated: 2026-12-16 03:20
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
- [x] 8. 학생 카드(출결 3택, 어휘 점수, 마감 과제 체크, 관찰 메모) + 자동 저장 연결, 결석 시 안내 문구 | 확인: 수동 확인 | 커밋: 289f581
- [x] 9. 독해·논술 '평가 추가' 열 | 확인: 수동 확인 | 커밋: 44064c7
- [ ] 10. `/ui-check` 모바일(390px) — 작업 7(옛 번호) 범위, 시안 비교 | 확인: `/ui-check`
- [ ] 11. `/ui-check` PC(1366px) — 작업 7(옛 번호) 범위, 시안 비교 | 확인: `/ui-check`
- [ ] 12. 과제 관리 화면 | 확인: `/ui-check`
- [ ] 13. 반과 학생 열 | 확인: `/ui-check`
- [ ] 14. 서랍 그래프 | 확인: `/ui-check`
- [ ] 15. 홈 카드 | 확인: `/ui-check`
- [ ] 16. e2e | 확인: `pnpm test:e2e`

## 지금 하던 일
- 작업10 재개: 모바일 캡처(t_record_55bdca93..._mobile.png, 743c4d3 수정 후)를 시안(mockup_record_mobile.png)과 비교함. 수업정보 카드는 일치(빈 데이터라 입력칸 비어있는 차이뿐, 정상). 학생 카드는 마감과제 체크 있음(이전 우려 해소). 그러나 시안에는 학생별 '어휘 시험 ��/20' 입력칸이 있는데 재캡처 화면에는 그게 전혀 안 보임 — 버그 수정(743c4d3, getWeekBoard에서 vocab assessment 자동생성)이 DB 쪽만 고친 거라 StudentCard.tsx(src/components/teacher/StudentCard.tsx)에 어휘 점수 input 자체가 없을 가능성. 다음: StudentCard.tsx 읽어서 vocab score input 렌더 여부 확인, 없으면 추가(studentId별 assessment_results 연결), 브라우저로 재확인 후 작업10 완료 처리.

## 막힌 것
- 두 세션 연속 완료한 작업 없음 (작업 10): 작업을 쪼개거나 읽는 양을 줄여야 함. 사람이 확인 후 `state.mjs unblock`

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
| 8 | 2026-12-15 12:36 | 2026-12-15 12:39 | 한도 | 8 |
| 9 | 2026-12-15 12:39 | 2026-12-15 12:45 | 한도 | 9 |
| 10 | 2026-12-15 12:47 | 2026-12-15 12:52 | 한도 |  |
| 11 | 2026-12-16 01:50 | 2026-12-16 01:54 | 한도 |  |
