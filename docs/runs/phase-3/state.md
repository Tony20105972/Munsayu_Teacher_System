---
phase: 3
status: running
branch: phase-3/lessons
doc: docs/plan/phases/phase-3-lessons.md
session: 10
started: 2026-12-15 09:34
updated: 2026-12-15 12:52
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
- 작업10 /ui-check 진행: 로그인(mailpit)+시드로 /t/record 실제 캡처 성공(모바일/데스크톱, artifacts/screens/t_record_*.png). 시안 강사페이지 html은 해시 탭(#record)이라 별도 캡처(mockup_record_mobile.png) 필요했음. 발견: 시안·설계문서(phase-3-lessons.md 58,86줄)에 학생 카드 마감 과제 체크 항목이 있어야 하는데 현재 StudentCard에는 없음 — 다음 세션에서 확인 후 고칠 것. 음성입력 버튼·AI 정리 버튼 문구 차이는 설계문서에 Phase4/8로 명시된 의도한 차이. 루트에 .scratch-*.mjs 임시 캡처 스크립트 남아있으면 지울 것(커밋 금지).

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
| 8 | 2026-12-15 12:36 | 2026-12-15 12:39 | 한도 | 8 |
| 9 | 2026-12-15 12:39 | 2026-12-15 12:45 | 한도 | 9 |
| 10 | 2026-12-15 12:47 | 2026-12-15 12:52 | 한도 |  |
