# Phase 3 보고서: 수업 기록, 성적, 과제

- 기간: 2026-12-15 ~ 2026-12-16 | 세션 16회 | 커밋 56개 | PR <생성 후 채움>
- 한 줄 요약: 강사가 수업 직후 휴대폰(390px)으로 한 주 기록(출결, 어휘 점수, 과제 확인, 관찰 메모)을 끝내면 어휘 성취도와 과제 완료율이 테이블에서 자동 계산되고, 다른 반 데이터는 반 단위뿐 아니라 학생 단위로도 쓰기·읽기가 거부된다.

## 1. 완료 기준

| 기준                                                                            | 결과 | 증거                                                                                                                                                                                                                                                              |
| ------------------------------------------------------------------------------- | ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 한 주 수업 기록을 휴대폰 390px에서 끝까지 입력할 수 있고 새로고침해도 남아 있음 | 통과 | `tests/e2e/record.spec.ts`(mobile, 6명 출결 입력 → 새로고침 → 유지, 가로 스크롤 없음)                                                                                                                                                                             |
| 어휘 성취도와 과제 완료 수가 테이블에서 계산됨                                  | 통과 | `src/server/analytics/weekly.test.ts`(`vocabPercent`, `homeworkSummary`), `assessments/score.test.ts`(`vocabHistory`), `assignments/queries.test.ts`(`completionRate`) — 기록에 숫자를 따로 적지 않고 `assessment_results`/`assignment_status`에서 매번 다시 계산 |
| 다른 반 데이터는 쓰기, 읽기 모두 거부됨                                         | 통과 | `board.test.ts`/`score.test.ts`/`assignments/queries.test.ts`의 "다른 반 담당 강사면 거부한다" 케이스 + 닫기 점검에서 추가한 "studentId가 이 반에 등록되지 않았으면 거부한다" 4건(아래 3절 참고)                                                                  |

## 2. 만든 것

| 종류            | 이름                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 테이블          | `drizzle/0002_organic_doomsday.sql` — `class_weeks`, `lesson_records`, `assessments`, `assessment_results`, `assignments`, `assignment_status` (+ down)                                                                                                                                                                                                                                                                                                                                       |
| 서버 함수       | `src/server/analytics/weekly.ts`(vocabPercent, homeworkSummary, compareWeeks), `src/server/lessons/queries.ts`(listWeeks, ensureWeek, updateWeekInfo, getWeekBoard, saveRecord), `src/server/assessments/queries.ts`(ensureAssessment, setScore, vocabHistory), `src/server/assignments/queries.ts`(createAssignment, updateAssignment, archiveAssignment, listAssigned, listDue, listDueWithStatus, toggleStatus, completionRate), `src/server/auth/scope.ts`에 `assertEnrolledInClass` 추가 |
| 화면            | `/t/record`, `/t/record/[weekId]`, `/t/homework`, `/t/students`(열 추가), `/t`(홈 카드), 강사 셸 상단 반/주차 선택(`ClassWeekBar`)                                                                                                                                                                                                                                                                                                                                                            |
| 설정, 환경 변수 | 없음(이번 Phase는 AI 없음, `config/cosmo/*.json` 변경 없음)                                                                                                                                                                                                                                                                                                                                                                                                                                   |

## 3. 검증

| 항목          | 결과                                                                                                             |
| ------------- | ---------------------------------------------------------------------------------------------------------------- |
| 단위 테스트   | 171 passed (닫기 점검에서 IDOR 회귀 테스트 4개 추가)                                                             |
| 가드 테스트   | 13 passed, 2 skipped                                                                                             |
| e2e           | 11 passed                                                                                                        |
| 문안 검사     | 통과                                                                                                             |
| CI            | <PR 생성 후 채움>                                                                                                |
| 점검 에이전트 | scope 높음 3건+중간 2건, pii 0건, copy 3건, spec 5건 (대부분 고침, 일부는 `docs/plan/backlog.md`에 기록 — 6·7절) |

## 4. 화면

| 화면                   | 캡처                                 | 시안과 다른 점                                                                                                                                                              |
| ---------------------- | ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/t/record/[weekId]`   | `/ui-check`(모바일 390px, PC 1366px) | 음성 입력 버튼 숨김(Phase 8 전까지 사양), 출결 버튼 배치·과제 체크 개수·결석 문구는 시안 CSS 충돌/픽스처 차이로 확인(버그 아님)                                             |
| `/t/homework`          | `/ui-check`(모바일, PC)              | 모바일에서 시안 2단 그리드가 안 접혀 생기는 가로 스크롤은 시안 쪽 반응형 누락(구현 1단이 맞음). 닫기 점검에서 "학생별 과제" 카드에 `기타` pill 추가해 "반 공통 과제"와 통일 |
| `/t/students`(열 추가) | `/ui-check`(모바일, PC)              | 최근 어휘·과제 완료율 열, 서랍 4주 그래프 모두 시안과 일치. 개발 DB 픽스처 날짜 차이로 빈 값 표시는 정상 동작                                                               |
| `/t`(홈 카드)          | `/ui-check`(모바일, PC)              | "이번 주 수업 기록 n/m명 입력" 카드만 추가(전체 홈은 Phase 5). 0/0명 표시는 픽스처 날짜 차이                                                                                |

## 5. 설계와 달라진 점

| 설계                                                               | 실제                                                                        | 이유                                                                                                                                 |
| ------------------------------------------------------------------ | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `src/server/lessons/scope.test.ts`에 다른 반 거부 테스트를 따로 둠 | `board.test.ts`/`score.test.ts`/`assignments/queries.test.ts`에 나눠 들어감 | 기능은 동일하게 커버되나 파일 구성이 다름 — 재구성하지 않고 그대로 둠(spec-checker 2026-12-16 지적)                                  |
| 빠른 추가에 과제 종류(kind) 선택 없음                              | 항상 `kind: 'other'`("기타")로 저장                                         | 작업 12 임시 결정. 완료 체크표 열 제목이 시안의 고정 3종 대신 과제 제목 원문으로 나오는 것도 같은 원인(spec-checker 2026-12-16 지적) |

## 6. 임시 결정과 사용자 답

- 임시 결정(작업 12): 빠른 추가 입력창에 종류 선택이 없어 종류는 항상 `other`로 저장. 되돌리는 법: 추가 행에 종류 select를 붙이면 됨
- 임시 결정(작업 13): 과제 완료율 집계 창을 어휘 4주 창과 맞춰 28일로. 되돌리는 법: `RECENT_WINDOW_DAYS` 상수만 바꾸면 됨
- 멈춤 항목 답(`docs/runs/phase-3/answers.md`): 작업 7(수업 기록 화면)을 7a~7d로 쪼갬(2026-12-15), 작업 10(`/ui-check`) 진행 중 발견한 진짜 버그(어휘 평가 자동 생성 안 됨)부터 먼저 고침(2026-12-16), 이후 작업 10/11 막힘은 모두 "그대로 진행" 승인

## 7. 남은 문제

- **닫기 점검에서 고친 것**: scope-auditor가 지적한 IDOR 3건(`saveRecord`, `setScore`, `createAssignment`/`updateAssignment`/`toggleStatus`가 반/주차/과제의 scope는 검사하면서 같이 받는 `studentId`가 그 반에 등록됐는지는 검사하지 않던 것) — `assertEnrolledInClass` 추가로 닫기 전에 고침, 회귀 테스트 4개 포함
- **닫기 점검에서 고친 것**: `t/record/[weekId]`의 "AI가 문장으로 정리합니다" 안내문이 Phase 1~8 AI 기능 금지를 어겨 문구 수정
- **PR 올라간 뒤 고침**: 권한 모델 결정(사용자, 2026-12-16) — 쓰기는 역할과 상관없이 `staff_class_assignments`에 그 반 담당으로 있어야 통과(`assertCanWriteClass`, ADR 0010). `saveRecord`/`setScore`/`createAssignment`/`updateAssignment`/`archiveAssignment`/`toggleStatus`/`ensureWeek`/`updateWeekInfo`/`ensureAssessment`에 적용, 회귀 테스트 추가(`scope.test.ts` 4개). `docs/plan/backlog.md`의 결정 필요 항목은 지움
- [이후] 상단 `ClassWeekBar`(쿠키)와 `/t/students`의 자체 반 탭(쿼리)이 따로 노는 것 — Phase 3가 상단 바를 추가하며 드러난 불일치(`docs/plan/backlog.md`)
- [이후] `StudentsTable`의 "상태" 열이 사양/시안에 없음(Phase 2부터, `docs/plan/backlog.md`)

## 8. 다음 Phase 준비물

- Phase 4(주간 피드백 작성과 검토) 설계 문서의 멈춤 항목은 아직 미확인 — 시작 전에 `docs/plan/phases/phase-4-*.md`를 읽고 확인 필요
- ADR 0010에 따라 Phase 4의 피드백 승인 액션도 같은 기준(`assertCanWriteClass`)을 적용해야 함
