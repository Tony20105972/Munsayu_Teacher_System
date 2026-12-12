# Phase 4: AI 주간 피드백 엔진 (5일)

## 목표
수업 기록을 저장하면 AI가 반 전체의 주간 피드백 초안(강점, 보완점, 코멘트)을 만들고, 강사가 검토 화면에서 고쳐 승인한다. 이름은 AI로 가지 않고, 숫자는 입력과 다르면 승인할 수 없다.

## 하지 않는 것
리포트에 넣을 사진 선택, 리포트 페이지 미리보기 (Phase 5). 월간 총평 (Phase 7).

## 1. 테이블 (`src/server/db/schema/intelligence.ts`)
```ts
ai_runs: id, purpose text check in ('weekly','monthly','vlm','eval'), model text not null,
         prompt_version text not null, input_hash text not null,
         status text check in ('ok','api_error','invalid_output','blocked_budget'),
         output jsonb null,  -- AI 출력만 ({호칭} 포함, 이름 없음). 입력은 저장하지 않음
         input_tokens int, output_tokens int, cache_read_tokens int, cache_write_tokens int,
         cost_usd numeric(10,6) not null default 0, latency_ms int, error text null,  -- 오류 메시지에 입력 넣지 않음
         branch_id uuid null, created_at
         index (input_hash, prompt_version, model) where status = 'ok', index (created_at)

feedback_drafts: id, lesson_record_id → lesson_records unique,
                 status text check in ('draft','needs_fix','approved'),
                 draft_strength text, draft_improve text, draft_comment text, draft_uncertain text,
                 final_strength text null, final_improve text null, final_comment text null,  -- null이면 draft와 같음
                 issues jsonb not null default '[]', source_hash text not null,  -- 생성 때 메모와 숫자 해시
                 prompt_version text, ai_run_id → ai_runs, generated_at,
                 approved_by → staff null, approved_at null, updated_at
```
- 화면 상태 `no_memo`(메모 없음), `absent`(결석)는 행 없이 계산한다 (`docs/spec/teacher-screens.md` 상태 표)
- 학부모에게 보이는 문장 = `final_* ?? draft_*` (`effectiveText(draft)` 한 곳에서만 계산)
- 마이그레이션 `0004_intelligence` + down

## 2. AI 입력 (`src/server/intelligence/ai-input.ts`)
```ts
// 서버 안에서만 쓰는 원본 기록. fixtures/guard-student-record.json이 이 모양의 예시다
export type AiSourceRecord = {
  student: { id: string; name: string; givenName: string; school: string | null; grade: string };
  guardian: { name: string | null; phone: string };
  classmateNames: string[];            // 같은 반 다른 학생 이름 (메모 가리기용)
  track: '독해반' | '논리반';
  lesson: { attendance: 'present' | 'late'; memo: string };
  numbers: { vocabPercent: number | null; vocabPrevPercent: number | null; homeworkDone: number; homeworkTotal: number };
  classWeek: { topic: string; topicNote: string };
};

// AI로 가는 유일한 모양. 이름, 연락처, 학교 필드가 없다 (가드 테스트가 검사)
export type AiStudentInput = {
  grade: string;
  track: '독해반' | '논리반';
  attendance: 'present' | 'late';
  memo: string;                        // 이름을 가린 메모
  numbers: { vocabPercent: number | null; vocabPrevPercent: number | null; homeworkDone: number; homeworkTotal: number };
  classWeek: { topic: string; topicNote: string };
};

export function toAiInput(r: AiSourceRecord): AiStudentInput
export function scrubNames(memo: string, self: { name: string; givenName: string }, classmates: string[]): string
```
- `scrubNames`: 메모 속 **이 학생** 이름(성명, 이름, 이름+이, 뒤 조사 포함)은 `{호칭}`으로, **다른 학생** 이름(성명, 호칭용 이름)은 `친구`로 바꾼다. 긴 이름부터 바꾼다
- **선생님이 메모에 학생 이름을 써도 AI로 가지 않는다.** 이 함수가 그 보장이다
- `fixtures/guard-student-record.json`을 이 타입에 맞게 고치고, 메모에 학생 이름(`민준이가 ...`)과 친구 이름을 넣어 가드 테스트가 가리기까지 검사하게 한다

## 3. LLM 호출 (`src/server/llm/`)
```ts
export type StructuredCall = {
  purpose: 'weekly' | 'monthly' | 'vlm' | 'eval';
  promptVersion: string;
  model: string;                       // env에서
  system: { text: string; cache?: boolean }[];
  user: string;
  jsonSchema: Record<string, unknown>;
  maxTokens: number;
  branchId?: string;
};
export type StructuredResult<T> =
  | { ok: true; data: T; runId: string; reused: boolean }
  | { ok: false; reason: 'budget' | 'api_error' | 'invalid_output'; runId: string; message: string };

export function callStructured<T>(call: StructuredCall, schema: ZodType<T>): Promise<StructuredResult<T>>
```
| 단계 | 규칙 |
|---|---|
| 1 해시 | `input_hash = sha256(정렬된 JSON {system, user, jsonSchema, model, promptVersion})` |
| 2 재사용 | 같은 해시, 버전, 모델의 `ok` 실행이 있으면 그 `output`을 Zod로 다시 검증해 돌려줌 (`reused: true`, 새 ai_runs 행 없음) |
| 3 한도 | 오늘(서울 기준) `cost_usd` 합이 `DAILY_COST_LIMIT_USD` 이상이면 `blocked_budget` 기록 후 `budget` |
| 4 호출 | Anthropic SDK. `cache: true`인 system 블록에 `cache_control: { type: 'ephemeral' }`. 출력은 **Structured Outputs(JSON Schema)**. 설치한 SDK가 지원하지 않으면 `tool_choice`로 도구 하나를 강제하는 방식으로 대체 (진행표에 기록) |
| 5 검증 | Zod 실패 → `invalid_output` |
| 6 기록 | ai_runs에 토큰(캐시 포함), 비용(`config.ai.pricePerMTok` × 사용량), 지연, 상태 |
- SDK 재시도: 429, 5xx만 2회. 타임아웃 30초
- `mock.ts`: 입력 해시로 고른 정해진 출력 (`{호칭}` 포함, 숫자는 입력 값만). `NODE_ENV=test` 또는 `LLM_MODE=mock`
- `cost.ts`: `todaySpendUsd(db)`, `estimateCostUsd(usage, prices)`

## 4. 프롬프트와 요청 (`src/server/intelligence/`)
| 파일 | 내용 |
|---|---|
| `prompts.ts` | `loadPrompt(version)`: `prompts/<version>.md`를 읽어 `## system`, `## output`, `## examples` 절로 나눔. `next.config`의 `outputFileTracingIncludes`에 `./prompts/**` 추가 |
| `schema.ts` | Zod `FeedbackOutput = { strength, improve, comment, uncertain }` + 같은 원본에서 만든 JSON Schema |
| `build-request.ts` | `buildFeedbackRequest(input: AiStudentInput, opts?: { promptVersion?: string }): Promise<StructuredCall>`. system = [system 절(cache), output 절(cache), examples 절(cache)], user = `<teacher_memo>` 태그 안의 입력 JSON. 버전 기본값 `config.ai.promptVersions.weekly` |
| `honorific.ts` | `renderHonorific(text, givenName)`: `{호칭}` 뒤 조사(은/는, 이/가, 을/를, 와/과)를 이름 받침에 맞춤 (`src/lib/josa.ts` 사용) |
| `validate.ts` | 5절 |
| `generate.ts` | 6절 |
| `effective.ts` | `effectiveText(draft)`: `final ?? draft` 세 필드 |

## 5. 검증 (`validateDraft`)
```ts
type Issue = { code: 'empty' | 'too_long' | 'number_mismatch' | 'banned_phrase' | 'name_included' | 'bad_placeholder'; field: 'strength' | 'improve' | 'comment'; detail: string };
validateDraft(text, ctx: { allowedNumbers: number[]; names: string[]; limits; banned }): { ok: boolean; issues: Issue[] }
```
| 검사 | 규칙 |
|---|---|
| empty | 강점, 보완점, 코멘트가 비어 있음 |
| too_long | `config.messageFormat.limits` (강점 40, 보완 40, 코멘트 400) |
| number_mismatch | 출력 속 숫자(`\d+(\.\d+)?`)가 허용 목록에 없음. 허용 = 입력 numbers + 차이(`diff`) + 메모, 주제 속 숫자 |
| banned_phrase | `config.bannedPhrases`의 middleDot, translationese, comparison, guarantee, internalTerms |
| name_included | 학생 성명, 호칭용 이름, 다른 학생 이름이 들어감 (검증은 서버에서 하므로 이름을 쓸 수 있음) |
| bad_placeholder | `{호칭}` 말고 다른 `{...}`가 있음 |
- 강사가 고친 문장(final)도 같은 함수로 다시 검증한다

## 6. 생성과 검토
### `generateWeek(scope, weekId, { studentIds? })`
1. `getWeekBoard`로 학생, 기록, 숫자를 모은다. 숫자는 analytics 함수로 계산 (`vocabPercent`, 지난주 `vocabHistory`, `homeworkSummary`)
2. 건너뜀: 결석, 메모 빈 학생, **이미 승인된 학생** (승인된 것은 절대 덮어쓰지 않음)
3. 학생마다 `AiSourceRecord` → `toAiInput` → `buildFeedbackRequest` → `callStructured` (동시 3개)
4. `validateDraft` → upsert: draft_* 갱신, **final_*는 null로 초기화**, status `draft` 또는 `needs_fix`, `source_hash`
5. `budget`이면 남은 학생을 멈추고 결과에 표시. `api_error`는 그 학생만 실패로 표시
6. 결과 `{ created, reused, needsFix, failed, skipped: { absent, noMemo, approved }, budgetStopped }`, audit `feedback.generate` (개수만)

### Server Actions (`src/server/intelligence/actions.ts`)
| 액션 | 규칙 | audit |
|---|---|---|
| `requestGeneration(weekId)` | 수업 기록 화면의 '저장하고 AI 정리 요청' | `feedback.generate` |
| `saveFinal(draftId, { strength, improve, comment })` | 승인된 초안은 거부 (먼저 승인 취소). 다시 검증해 status와 issues 갱신 | `feedback.edit` (바뀐 필드 이름만) |
| `approve(draftId)` | 검증 통과 + **source_hash가 현재 메모, 숫자와 같을 때만**. 다르면 "메모가 바뀌었습니다. 다시 만들어 주세요" | `feedback.approve` |
| `unapprove(draftId)` | 검증 결과에 따라 draft 또는 needs_fix | `feedback.unapprove` |
| `regenerate(draftId)` | 그 학생만 `generateWeek` | `feedback.generate` |

### `getReviewBoard(scope, weekId, selectedStudentId?)`
학생 목록(이름, 계산된 상태), 선택한 학생의 원문(출결, 어휘, 과제, 메모), 초안(draft, final), issues, 호칭 치환 미리보기, **문자 미리보기**(`config.messageFormat.weeklyLms`에 값 채움)와 `lmsBytes`.

## 7. 화면
| 라우트 | 내용 |
|---|---|
| `/t/record/[weekId]` | 하단에 '저장하고 AI 정리 요청' 버튼. 진행 중 표시 → 끝나면 검토 화면으로 |
| `/t/review/[weekId]` | 시안 'AI 피드백 검토': 왼쪽 학생 목록과 상태, 가운데 원문, 초안 편집(글자 수), 학부모에게 보이는 문장(금지 표현 빨간 표시), 자동 검증 목록, 다시 만들기, 승인과 승인 취소, 오른쪽 휴대폰 문자 미리보기와 바이트 수. **'리포트에 넣을 사진', '리포트 페이지 미리보기'는 Phase 5** |
| 강사 메뉴 | 'AI 피드백 검토' + 검토 대기, 검증 경고 수 배지 |
| 오류 화면 | 한도 초과: "오늘 AI 사용 한도에 도달했습니다. 내일 다시 시도하거나 관리자에게 문의하세요" (문구는 `message-format.json`이 아니라 강사 화면 문구라 코드에 둠) |

## 8. eval (`eval/run.ts`)
- `pnpm eval -- --cases eval/cases/feedback.sample.jsonl --prompt feedback_v1 --repeat 1 [--dry]`
- `--dry`: 호출 없이 사례 수, 예상 토큰, 예상 비용만 출력 (실행 전 확인용)
- 사례마다 `buildFeedbackRequest(case.input)` → `callStructured`(purpose `eval`, 실제 API, `LLM_MODE=live` 필요) → `validateDraft` + `expect` 검사(mustMention, mustNotMention, uncertain, allowedNumbers)
- 결과 `eval/results/<날짜>_<버전>.json`: 사례 id별 통과, 실패 사유, 토큰, 비용. 입력 원문과 출력 원문은 넣지 않는다

## 9. 테스트
| 테스트 | 확인 |
|---|---|
| `honorific.test.ts` | 민준이는, 서아는, 하늘이가, 조사 없는 `{호칭}` → 민준이 |
| `ai-input.test.ts` | 메모 속 '김민준', '민준이가', '민준', 친구 이름이 모두 가려짐, 결과 타입에 이름 필드 없음 |
| `validate.test.ts` | issue 6종 각각, 고친 문장 재검증 |
| `build-request.test.ts` | system 블록 3개 모두 cache, user에 `<teacher_memo>`, 이름 없음 |
| `src/server/llm/call.test.ts` (PGlite + SDK mock) | 같은 입력 재사용(호출 1번), 한도 초과 차단, Zod 실패 → invalid_output, 토큰과 비용 기록 |
| `generate.test.ts` (PGlite + mock) | 결석, 메모 없음, 승인됨 건너뜀, 다시 만들면 final 초기화, needs_fix 상태 |
| `actions.test.ts` | needs_fix 승인 거부, 메모 바뀐 뒤 승인 거부, 승인된 초안 수정 거부, audit 행 |
| `tests/guards/no-pii-to-ai.test.ts` | 이제 건너뜀 없이 3개 모두 실행되어 통과 |
| `tests/e2e/review.spec.ts` (mock LLM) | 기록 → AI 정리 → 검토 → 고치기 → 승인 → 상태 '승인됨' |

## 작업 순서
| # | 작업 | 확인 |
|---|---|---|
| 1 | `/db-change`: ai_runs, feedback_drafts | 적용, 되돌리기 |
| 2 | ai-input(타입, toAiInput, scrubNames), fixture 갱신 + 테스트 | `ai-input.test.ts`, 가드 1, 2 |
| 3 | honorific, validate + 테스트 | 단위 테스트 |
| 4 | llm: client(SDK), mock, cost, callStructured + 테스트 | `call.test.ts` |
| 5 | prompts 로더, schema, build-request + 테스트 | 가드 3 실행, 통과 |
| 6 | generate + 테스트 | `generate.test.ts` |
| 7 | actions, getReviewBoard + 테스트 | `actions.test.ts` |
| 8 | 수업 기록 버튼, 검토 화면, 메뉴 배지 | `/ui-check` (시안 비교) |
| 9 | eval run.ts (`--dry` 먼저) | `pnpm eval -- --dry` |
| 10 | 실제 eval (비용 확인 후) | `/run-eval`, 결과를 진행표에 |
| 11 | e2e | `pnpm test:e2e` |

## 완료 기준
- 반 6명 일괄 생성, 검증 실패 학생은 승인 버튼이 꺼짐
- `pnpm eval` 결과: 한도 초과 0, 다른 숫자 0, 금지 표현 0, 실명 0
- 같은 입력으로 다시 생성하면 API를 부르지 않음 (ai_runs 행이 늘지 않음)
- 메모에 학생 이름을 써도 AI 요청에 이름이 없음 (가드 테스트)

## 정할 것
| 항목 | 기본값 | 표시 |
|---|---|---|
| 주간 피드백 모델 (`FEEDBACK_MODEL`) | 사용자가 정함 | **멈춤** |
| 하루 비용 한도 | 5달러 (`.env.example`) | **멈춤** (비용 한도) |
| 모델 단가 (`config/cosmo/ai.json`) | 비어 있음, 배포 전 채움 | **멈춤** |
| 메모 바뀐 뒤 승인 | 막음, 다시 만들기 필요 | 기본값 |
| 동시 생성 수 | 3 | 기본값 |
