---
phase: 3
status: blocked
branch: phase-3/lessons
doc: docs/plan/phases/phase-3-lessons.md
session: 11
started: 2026-12-15 09:34
updated: 2026-12-16 01:54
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
- [ ] 10. 작업 7(옛 번호) 전체 `/ui-check` (390px, 시안 비교) | 확인: `/ui-check`
- [ ] 11. 과제 관리 화면 | 확인: `/ui-check`
- [ ] 12. 반과 학생 열, 서랍 그래프, 홈 카드 | 확인: `/ui-check`
- [ ] 13. e2e | 확인: `pnpm test:e2e`

## 지금 하던 일
- 작업10 검증 완료: StudentCard 마감과제 체크 섹션은 이미 정상 구현됨(스크림카드 147~163줄). 지난 세션 우려는 seed 데이터에 과제가 없어서 생긴 착시였음 — 로컬 DB에 테스트용 assignment 1건(id d3f83bb4-810c-4691-bbea-08ec01dc8d35, class 예비6논리반 cd32b049, dueDate 2026-12-19) 직접 insert 후 /t/record/55bdca93-79e0-468d-9608-da4301bcd0ae 재캡처(artifacts/screens/t_record_55bdca93..._mobile/desktop.png)로 체크박스 렌더 확인함. fixtures/seed.ts에는 반영 안 함(로컬 DB 전용 임시 데이터, 다음 세션에서 필요시 삭제). 남은 일: mockup_record_mobile.png과 이번 캡처 전체 비교(과제 라벨 '마감 과제' vs 시안 '과제 (N주차에 낸 것)'은 설계문서 기준이라 의도한 차이로 보임, 그 외 차이 목록화 안 함), desktop 캡처 비교, 작업10 완료 처리. 루트에 .tmp-*.ts/.tmp-*.mjs 임시 스크립트 남아있으면 커밋에서 빼고 지울 것.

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
