# Phase 4: 주간 피드백 작성과 검토 (3일)

## 목표

강사가 수업 기록을 보면서 학생마다 강점, 보완점, 코멘트를 직접 쓰고, 검사를 통과하면 승인한다. 자주 쓰는 문장은 문장 모음에서 골라 넣는다. **AI API는 쓰지 않는다** (ADR 0009). AI 초안은 Phase 9(선택).

## 하지 않는 것

AI 초안, `ai_runs`, 프롬프트, eval (모두 Phase 9). 리포트에 넣을 사진 선택, 리포트 미리보기 (Phase 5).

## 1. 테이블 (`src/server/db/schema/feedback.ts`)

```ts
feedback_drafts: id, lesson_record_id → lesson_records unique,
                 status text check in ('draft','needs_fix','approved'),
                 final_strength text not null default '', final_improve text not null default '',
                 final_comment text not null default '',      -- 강사가 쓴 문장 (학부모에게 나감)
                 issues jsonb not null default '[]',
                 written_by → staff, approved_by → staff null, approved_at null, created_at, updated_at
```

- 테이블 이름 `feedback_drafts`와 `final_*` 열은 Phase 9에서 `draft_*`(AI 초안) 열만 더하면 되도록 이렇게 둔다
- 화면 상태: 행 없음 + 메모 있음 → **작성 전**, `draft` → **작성 중**, `needs_fix` → **검사 경고**, `approved` → **승인됨**, 결석 → **결석 (제외)**
- 마이그레이션 `drizzle/0003_red_chronomancer.sql` + down (설계 시점의 가제 `0004_feedback`에서 실제 생성된 파일명으로)

## 2. 문장 모음 (`config/cosmo/phrase-bank.json`)

- `strength`, `improve` 각각 분류별 문장 목록 (예: 근거 찾기, 토의 태도, 어휘, 글쓰기, 과제). 문장 속 학생 자리는 `{호칭}` (`{호칭}는` 처럼 받침 없는 조사로 씀)
- 검토 화면에서 고르면 칸에 들어가고 고칠 수 있다. 문장 모음도 `pnpm check:copy` 대상
- 문장을 바꾸는 것은 학부모 문안 변경이라 사용자 확인 (변경 감시가 주의로 알림)

## 3. 서버 모듈 (`src/server/feedback/`)

| 파일           | 내용                                                                                                                                                                                                                                |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `honorific.ts` | `renderHonorific(text, givenName)`: `{호칭}` 뒤 조사(은/는, 이/가, 을/를, 와/과)를 이름 받침에 맞춤 (`src/lib/josa.ts`). 강사가 이름을 직접 써도 그대로 둠                                                                          |
| `validate.ts`  | `validateFeedback(text, ctx)` → `{ ok, issues }` (4절)                                                                                                                                                                              |
| `effective.ts` | `effectiveText(draft)`: 학부모에게 나갈 세 문장. Phase 4에서는 `final_*`, Phase 9에서 `final                                                                                                                                        |     | draft` |
| `board.ts`     | `getFeedbackBoard(scope, weekId, selectedStudentId?)`: 학생 목록과 계산된 상태, 선택 학생의 원문(출결, 어휘, 과제, **메모**), 쓴 문장, issues, 호칭 치환 미리보기, **문자 미리보기**(`config.messageFormat.weeklyLms`)와 `lmsBytes` |
| `actions.ts`   | 5절                                                                                                                                                                                                                                 |

## 4. 검사 (`validateFeedback`)

```ts
type Issue = {
  code: "empty" | "too_long" | "banned_phrase" | "bad_placeholder";
  field: "strength" | "improve" | "comment";
  detail: string;
};
```

| 검사            | 규칙                                                                                     |
| --------------- | ---------------------------------------------------------------------------------------- |
| empty           | 강점, 보완점, 코멘트 중 빈 칸                                                            |
| too_long        | `config.messageFormat.limits` (강점 40, 보완 40, 코멘트 400)                             |
| banned_phrase   | `config.bannedPhrases`의 middleDot, translationese, comparison, guarantee, internalTerms |
| bad_placeholder | `{호칭}` 말고 다른 `{...}`                                                               |

- 숫자, 이름 검사는 하지 않는다 (강사가 직접 쓰는 문장이라서). 숫자 칸은 Phase 3 계산값이 따로 보인다

## 5. Server Actions

| 액션                                                              | 규칙                                                                                                                       | audit                            |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| `saveFeedback(weekId, studentId, { strength, improve, comment })` | 없으면 만들고 있으면 고침 (자동 저장, 600ms). 승인된 것은 거부 (먼저 승인 취소). 저장할 때마다 검사해 status와 issues 갱신 | 처음 만들 때만 `feedback.create` |
| `approve(draftId)`                                                | 검사 통과일 때만                                                                                                           | `feedback.approve`               |
| `approveAll(weekId)`                                              | 그 주 검사 통과한 '작성 중' 전부 승인. 결과 개수                                                                           | `feedback.approve` (개수)        |
| `unapprove(draftId)`                                              | 검사 결과에 따라 draft 또는 needs_fix                                                                                      | `feedback.unapprove`             |
| `copyFromLastWeek(weekId, studentId)`                             | 지난주 문장을 칸에 채움 (고쳐 쓰는 출발점)                                                                                 |                                  |

- 승인 뒤 다시 고치려면 승인 취소 → 고치기 → 승인. 수정은 `feedback.edit`로 남긴다 (승인 취소 상태에서 고친 경우)

## 6. 화면

| 라우트               | 내용                                                                                                                                                                                                                                                                                                                                                                                               |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/t/record/[weekId]` | 하단 버튼 **'저장하고 피드백 쓰기'** → `/t/review/[weekId]`                                                                                                                                                                                                                                                                                                                                        |
| `/t/review/[weekId]` | 시안 'AI 피드백 검토' 화면의 배치를 그대로 쓰되 **제목은 '주간 피드백'**, AI 관련 문구와 '다시 만들기' 버튼은 없음. 왼쪽 학생 목록과 상태, 가운데 원문(메모 포함) → 강점, 보완점(글자 수, **문장 모음 고르기**), 코멘트 → 학부모에게 보이는 문장(금지 표현 빨간 표시) → 검사 목록 → 승인, 승인 취소, '지난주 문장 가져오기'. 위쪽에 '검사 통과 모두 승인'. 오른쪽 휴대폰 문자 미리보기와 바이트 수 |
| 강사 메뉴            | '주간 피드백' + 작성 전, 검사 경고 수 배지                                                                                                                                                                                                                                                                                                                                                         |

- 시안과 다른 점(AI 문구 없음, 문장 모음 추가)은 의도한 차이로 진행표에 적는다

## 7. 테스트

| 테스트                                         | 확인                                                                                                       |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `src/server/feedback/honorific.test.ts`        | 민준이는, 서아는, 하늘이가, 조사 없는 `{호칭}` → 민준이, 이름을 직접 쓴 문장은 그대로                      |
| `src/server/feedback/validate.test.ts`         | issue 4종 각각, 문장 모음 문장 전부 통과                                                                   |
| `src/server/config/index.test.ts` 추가         | `phrase-bank.json` 스키마, 모든 문장이 금지 표현 없음                                                      |
| `src/server/feedback/actions.test.ts` (PGlite) | 결석 학생 저장 거부, needs_fix 승인 거부, 승인된 것 수정 거부, approveAll 개수, audit 행, 다른 반 거부     |
| `tests/e2e/feedback.spec.ts`                   | 수업 기록 → 피드백 쓰기 → 문장 모음으로 채우기 → 고치기 → 승인 → 상태 '승인됨', 390px에서 가로 스크롤 없음 |

## 작업 순서

| #   | 작업                                        | 확인                                 |
| --- | ------------------------------------------- | ------------------------------------ |
| 1   | `/db-change`: feedback_drafts               | 적용, 되돌리기                       |
| 2   | 문장 모음 config + 스키마 + 테스트          | `index.test.ts`, `pnpm check:copy`   |
| 3   | honorific, validate, effective + 테스트     | 단위 테스트                          |
| 4   | board, actions + 테스트                     | `actions.test.ts`                    |
| 5   | 수업 기록 버튼, 주간 피드백 화면, 메뉴 배지 | `/ui-check` (시안 비교, 차이는 기록) |
| 6   | e2e                                         | `pnpm test:e2e`                      |

## 완료 기준

- 반 학생 모두의 피드백을 쓰고 승인할 수 있고, 검사 경고가 있으면 승인 버튼이 꺼짐
- 문장 모음으로 강점, 보완점을 채우면 호칭이 이름에 맞게 바뀌어 보임
- 문자 미리보기 바이트 수가 2000을 넘으면 경고
- AI API 호출 코드가 없음 (`@anthropic-ai/sdk` 의존성 없음)

## 정할 것

| 항목                       | 기본값                                                     | 표시                 |
| -------------------------- | ---------------------------------------------------------- | -------------------- |
| 문장 모음 첫 내용          | 분류 5개, 강점과 보완 각 4~6문장 초안 (`phrase-bank.json`) | 사용자가 다듬기 권장 |
| '검사 통과 모두 승인' 버튼 | 둔다                                                       | 기본값               |
