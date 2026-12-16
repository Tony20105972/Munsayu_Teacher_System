---
phase: 3
status: blocked
branch: phase-3/lessons
doc: docs/plan/phases/phase-3-lessons.md
session: 11
started: 2026-12-15 09:34
updated: 2026-12-16 02:06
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
- 작업10(ui-check) 조사 완료, 코드 수정은 아직 안 함. 확정: (C)반이름 '예비6'이 맞음(roster import 테스트들이 '예비6 논리반' 씀, 시안 '예비초6'은 시안 자체 샘플 텍스트일 뿐) → 의도한 차이. (D)출결 버튼 가로 1줄 배치 유지 결정(임시 결정: 되돌리기 쉬움, 390px 스크롤 없음, 기능 동일) → docs/progress.md에 임시 결정으로 적을 것. (E)마감 과제 체크 1개만 보임은 버그 아님: StudentCard가 student.dueAssignments 배열을 그대로 map 하므로 여러 개면 여러 체크박스 나옴. 시드 데이터에 이 주차 과제가 1개뿐이라 그런 것(의도한 차이, 테스트 데이터 차이일 뿐). (F)★진짜 버그 확정★: 학생 카드에 어휘 점수 입력칸이 전부 안 보임. 원인: StudentCard는 board.assessments(실제 DB assessments 행)만 렌더하는데, vocab assessment는 LessonInfoCard의 '어휘 시험 만점' 입력을 강사가 한 번 고쳐야 setVocabMaxScoreAction→ensureAssessment로 비로소 생성됨(src/app/(teacher)/t/record/actions.ts:18-25). 새로 만들어진 주차는 이 입력을 건드리기 전까지 assessments가 비어 있어 점수 칸 자체가 전부 안 뜸. 사양(phase-3-lessons.md 64,86줄)은 '어휘는 주차당 1개, 기본 만점 20'이라 주차 생성 시 자동 존재해야 함(독해/논술과 달리 '평가 추가' 버튼 없이). 다음 세션: 1)src/server/lessons/queries.ts의 ensureWeek(또는 getWeekBoard)에서 vocab assessment를 기본값 20으로 자동 생성하도록 고치기(ensureAssessment 재사용), board.test.ts에 케이스 추가, pnpm test. 2)고친 뒤 StudentCard에 어휘 점수 칸 뜨는지 재확인(이번엔 재캡처 필요, 수정 검증이라 예외). 3)docs/runs/phase-3/answers.md에 이번 작업분할 지시 내용 기록(아직 안 적음, state.md '지금 하던 일' 참고). 4)state.md 작업목록: 10→10(모바일)+11(PC), 12(반과학생/서랍그래프/홈카드)를 셋으로, e2e 번호 밀기. 5)task11: artifacts/screens/mockup_COSMO_강사페이지_시안_desktop.png이 record 탭인지 확인(해시탭 시안이라 아닐 수 있음, 아니면 '비교 생략'만 적고 끝). 6)위 다 끝나면 작업10·11 완료처리, unblock. 루트 .tmp-* 파일은 이번 확인 시점에 이미 없음(깨끗함).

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
