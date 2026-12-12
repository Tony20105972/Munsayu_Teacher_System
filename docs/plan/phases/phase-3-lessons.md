# Phase 3: 수업 기록, 성적, 과제 (4일)

## 목표
강사가 수업 직후 휴대폰으로 한 주 기록(출결, 어휘 점수, 과제 확인, 관찰 메모)을 끝낸다. 리포트에 쓰일 숫자는 이 테이블에서 계산된다.

## 하지 않는 것
주간 피드백 작성 (Phase 4). '저장하고 피드백 쓰기' 버튼은 Phase 4에서 붙인다. 음성 입력 버튼은 숨김 (Phase 8).

## 1. 테이블 (`src/server/db/schema/lessons.ts`)
```ts
class_weeks: id, class_id → classes, date date not null, topic text, topic_note text,
             home_question text, created_at, updated_at
             unique (class_id, date)

lesson_records: id, class_week_id → class_weeks, student_id → students,
                attendance text not null default 'present' check in ('present','late','absent'),
                memo text not null default '',  -- 학생 관찰. AI 재료. 로그 금지
                memo_updated_at timestamptz null, updated_by → staff, created_at, updated_at
                unique (class_week_id, student_id)

assessments: id, class_week_id → class_weeks, kind text check in ('vocab','reading','writing'),
             title text null, max_score numeric(6,2) not null check (max_score > 0), created_at
             unique (class_week_id, kind) where kind = 'vocab'

assessment_results: id, assessment_id → assessments, student_id → students,
                    score numeric(6,2) not null check (score >= 0), updated_by → staff, updated_at
                    unique (assessment_id, student_id)

assignments: id, class_id → classes, assigned_week_id → class_weeks, due_date date not null,
             kind text check in ('reading','exercise','rewrite','other'), title text not null,
             student_id → students null  -- null이면 반 공통
             created_by → staff, archived_at, created_at, updated_at
             index (class_id, due_date)

assignment_status: assignment_id → assignments, student_id → students, done boolean not null,
                   checked_by → staff, checked_at timestamptz, primary key (assignment_id, student_id)
```
- 화면 표시: attendance 출석, 지각, 결석 / kind 책 읽기, 독해 문제, 고쳐 쓰기, 기타 / assessment 어휘, 독해, 논술
- **데이터 모델 문서의 `class_weeks.vocab_max`는 없앤다** (만점은 `assessments.max_score`). 같은 커밋에서 `docs/spec/data-model.md` 수정
- 마이그레이션 `0003_lessons` + down

## 2. 순수 함수 (`src/server/analytics/` + `src/lib/`)
| 파일 | 함수 | 규칙 |
|---|---|---|
| `src/server/analytics/weekly.ts` | `vocabPercent(score, max)` | `Math.round(score / max * 100)`, 결과 0~100 |
| | `homeworkSummary(due: {id}[], statuses)` | `{ done, total }`. 상태 행이 없으면 미완료 |
| | `compareWeeks(cur: number \| null, prev: number \| null)` | `{ kind: 'up' \| 'same' \| 'down' \| 'none', diff }` (none: 둘 중 하나라도 null) |
| `src/lib/date.ts` 추가 | `weekLabel(date)` | "12월 3주차" = 그 달의 `ceil(일 / 7)`번째 |
| | `classDatesAround(weekday, today, back = 8, ahead = 1)` | 주차 선택 목록용 날짜들 |

## 3. 서버 모듈
### `src/server/lessons/`
| 함수 | 동작 |
|---|---|
| `listWeeks(scope, classId)` | 실제 있는 주차 + `classDatesAround`로 만든 날짜를 합친 선택 목록 `{ date, label, weekId? }[]` |
| `ensureWeek(scope, classId, date)` | 없으면 만들고 id 반환. 날짜 요일이 반 요일과 다르면 오류 |
| `updateWeekInfo(scope, weekId, { topic, topicNote, homeQuestion })` | |
| `getWeekBoard(scope, weekId)` | 수업 기록 화면 한 번에: 주차 정보, 그 날짜에 수강 중인 학생 목록(이름, 호칭용 이름), 각 학생의 기록, 어휘 점수, **그 날짜가 마감인 과제**(반 공통 + 그 학생 개별)와 완료 여부, 평가 목록 |
| `saveRecord(scope, weekId, studentId, { attendance?, memo? })` | upsert. memo가 바뀌면 `memo_updated_at` 갱신 |

### `src/server/assessments/`
| 함수 | 동작 |
|---|---|
| `ensureAssessment(scope, weekId, kind, maxScore, title?)` | 어휘는 주차당 1개. 기본 만점 20 (화면 입력) |
| `setScore(scope, assessmentId, studentId, score \| null)` | null이면 결과 삭제. `score > max`면 오류 |
| `vocabHistory(scope, studentId, upToDate, weeks = 4)` | `{ date, percent \| null }[]` (서랍 그래프, Phase 5 리포트의 지난주 비교) |

### `src/server/assignments/`
| 함수 | 동작 |
|---|---|
| `createAssignment(scope, { classId, assignedWeekId, dueDate, kind, title, studentId? })` | 마감일 기본값: 다음 수업일 |
| `updateAssignment`, `archiveAssignment` | archive는 audit `assignment.archive` |
| `listAssigned(scope, weekId)` | 이번 주에 낸 과제 (과제 관리 화면 위쪽) |
| `listDue(scope, classId, dueDate)` | 이번 주가 마감인 과제 (완료 체크표) |
| `toggleStatus(scope, assignmentId, studentId, done)` | upsert, `checked_by`, `checked_at` |
| `completionRate(scope, studentId, from, to)` | 서랍의 과제 완료율 |

- 모든 함수 첫 줄에서 `assertClass(scope, classId)` 또는 주차의 반으로 범위 검사
- 자동 저장은 audit하지 않는다. 삭제(archive)만 audit

## 4. 화면
| 라우트 | 내용 |
|---|---|
| 강사 셸 상단 | 반 선택(담당 반이 2개 이상일 때), 주차 선택(`listWeeks`). 선택은 URL의 weekId와 쿠키 `cosmo_class` |
| `/t/record` | 마지막으로 본 반의 이번 수업 주차로 이동 (`ensureWeek`) |
| `/t/record/[weekId]` | 시안 '수업 기록': 수업 정보 카드(주제, 설명, 함께 나눌 질문, 어휘 만점), 학생 카드(출결 3택, 어휘 점수, 마감 과제 체크, 관찰 메모). 결석이면 입력 칸 대신 안내 문구. 독해, 논술 평가는 '평가 추가'로 열이 생김 |
| `/t/homework` | 시안 '과제 관리': 이번 주에 낸 반 공통 과제, 학생별 과제, 이번 주 마감 과제 완료 체크표 |
| `/t/students` | Phase 2 표에 '최근 어휘'(작은 선 그래프 + %), '과제 완료율' 열을 켬. 서랍에 어휘 4주 그래프 |
| `/t` 홈 | "이번 주 수업 기록 n/m명 입력" 카드와 수업 기록 바로 가기 (전체 홈은 Phase 5) |

### 자동 저장
- 학생 카드는 클라이언트 컴포넌트. 입력이 멈추고 600ms 뒤 `saveRecord` 또는 `setScore`
- 상단 저장 상태: "저장 중..." → "모든 내용 저장됨", 실패하면 "저장 실패, 다시 시도" + 재시도
- 같은 칸을 두 기기에서 고치면 나중 저장이 이긴다 (1인 강사 기준, 정할 것 참고)

## 5. 테스트
| 테스트 | 확인 |
|---|---|
| `src/server/analytics/weekly.test.ts` | 반올림, 0점, 만점, 상태 행 없음, compare 4종 |
| `src/lib/date.test.ts` 추가 | 12월 19일 → 12월 3주차, 1일 → 1주차, 31일 → 5주차 |
| `src/server/lessons/board.test.ts` (PGlite) | 그 날짜 이후 등록한 학생은 이전 주차에 안 나옴, 반을 옮긴 학생, 마감 과제(공통 + 개별)가 맞게 나옴 |
| `src/server/lessons/scope.test.ts` (PGlite) | 다른 반 주차에 saveRecord, setScore, toggleStatus 모두 거부 |
| `src/server/assessments/score.test.ts` | 만점 초과 거부, null이면 삭제 |
| `tests/e2e/record.spec.ts` | 390px 화면에서 6명 기록 입력 → 새로고침 → 그대로, 가로 스크롤 없음 |

## 작업 순서
| # | 작업 | 확인 |
|---|---|---|
| 1 | `/db-change`: class_weeks, lesson_records, assessments, assessment_results, assignments, assignment_status. 데이터 모델 문서 수정 | 적용, 되돌리기 |
| 2 | analytics weekly, lib date + 테스트 | `pnpm test` |
| 3 | lessons 모듈 (listWeeks, ensureWeek, getWeekBoard, saveRecord) + 테스트 | `board.test.ts`, `scope.test.ts` |
| 4 | assessments 모듈 + 테스트 | `score.test.ts` |
| 5 | assignments 모듈 + 테스트 | 단위 테스트 |
| 6 | 상단 반, 주차 선택 + 자동 저장 상태 | `/ui-check` |
| 7 | 수업 기록 화면 | `/ui-check` (390px, 시안 비교) |
| 8 | 과제 관리 화면 | `/ui-check` |
| 9 | 반과 학생 열, 서랍 그래프, 홈 카드 | `/ui-check` |
| 10 | e2e | `pnpm test:e2e` |

## 완료 기준
- 한 주 수업 기록을 휴대폰 390px에서 끝까지 입력할 수 있고 새로고침해도 남아 있음
- 어휘 성취도와 과제 완료 수가 테이블에서 계산됨 (기록에 숫자를 따로 적지 않음)
- 다른 반 데이터는 쓰기, 읽기 모두 거부됨

## 정할 것
| 항목 | 기본값 | 표시 |
|---|---|---|
| 주차 이름 | 그 달의 `ceil(일/7)`주차 ("12월 3주차") | 기본값 |
| 어휘 만점 기본값 | 20점, 주차마다 바꿀 수 있음 | 기본값 |
| 동시 수정 | 나중 저장이 이김 | 기본값 |
| 과제 마감 기본값 | 다음 수업일 | 기본값 |
