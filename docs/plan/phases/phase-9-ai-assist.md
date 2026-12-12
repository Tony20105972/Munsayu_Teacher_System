# Phase 9 (선택): AI 초안, 손글씨 인식 (7~10일)

## 시작 조건
**이 Phase는 선택이다.** Phase 1~8은 AI 없이 완성된다 (ADR 0009). 아래가 모두 정해졌을 때만 시작한다. `docs/runs/phase-9/answers.md`에 답이 없으면 preflight가 멈춘다.
- 학생 관찰 메모, 첨삭본 사진을 외부 AI로 보내도 되는지 (학원 결정, 보호자 안내 필요 여부)
- 모델, 하루 비용 한도, 단가
- 넣을 근거: Phase 6 지표(작성 시간, 문장 모음 사용률 등)나 다른 학원 판매 계획

## 목표
강사가 버튼을 누르면 AI가 주간 피드백, 월간 총평 **초안**을 쓰고, 강사는 Phase 4, 7 화면에서 고쳐 승인한다. 첨삭본 손글씨를 글자로 읽는다. 이름은 AI로 가지 않고, 숫자는 입력과 다르면 승인할 수 없다. 모든 AI 기능은 `app_settings.features.ai`로 끄고 켤 수 있고, 꺼도 Phase 1~8은 그대로다.

## 1. 테이블
```ts
ai_runs: id, purpose text check in ('weekly','monthly','vlm','eval'), model text not null,
         prompt_version text not null, input_hash text not null,
         status text check in ('ok','api_error','invalid_output','blocked_budget'),
         output jsonb null,  -- AI 출력만 ({호칭} 포함, 이름 없음). 입력은 저장하지 않음
         input_tokens int, output_tokens int, cache_read_tokens int, cache_write_tokens int,
         cost_usd numeric(10,6) not null default 0, latency_ms int, error text null, branch_id uuid null, created_at
         index (input_hash, prompt_version, model) where status = 'ok', index (created_at)

-- Phase 4, 7 테이블에 열 추가
feedback_drafts + draft_strength text null, draft_improve text null, draft_comment text null, draft_uncertain text null,
                  source_hash text null, prompt_version text null, ai_run_id → ai_runs null, generated_at null
monthly_reports + draft_summary text null, draft_next text null, source_hash text null,
                  prompt_version text null, ai_run_id → ai_runs null, generated_at null
media_assets    + key_masked text null, mask_rects jsonb null, ocr_status text null check in ('pending','ok','failed'),
                  ocr_text text null, ocr_text_final text null, ocr_run_id → ai_runs null
```
- `effectiveText(draft)`는 이제 `final_* || draft_*` (Phase 4의 `effective.ts` 한 곳만 바꿈)
- 마이그레이션 `0009_ai` + down

## 2. AI 입력 (`src/server/intelligence/ai-input.ts`)
```ts
// 서버 안에서만 쓰는 원본 기록. fixtures/guard-student-record.json이 이 모양의 예시다
export type AiSourceRecord = {
  student: { id: string; name: string; givenName: string; school: string | null; grade: string };
  guardian: { name: string | null; phone: string };
  classmateNames: string[];
  track: '독해반' | '논리반';
  lesson: { attendance: 'present' | 'late'; memo: string };
  numbers: { vocabPercent: number | null; vocabPrevPercent: number | null; homeworkDone: number; homeworkTotal: number };
  classWeek: { topic: string; topicNote: string };
};

// AI로 가는 유일한 모양. 이름, 연락처, 학교 필드가 없다 (가드 테스트가 검사)
export type AiStudentInput = {
  grade: string; track: '독해반' | '논리반'; attendance: 'present' | 'late';
  memo: string;                        // 이름을 가린 메모
  numbers: AiSourceRecord['numbers'];
  classWeek: AiSourceRecord['classWeek'];
};
export function toAiInput(r: AiSourceRecord): AiStudentInput
export function scrubNames(memo: string, self: { name: string; givenName: string }, classmates: string[]): string
```
- `scrubNames`: 메모 속 이 학생 이름(성명, 이름, 이름+이, 뒤 조사)은 `{호칭}`, 다른 학생 이름은 `친구`. 긴 이름부터
- `fixtures/guard-student-record.json`을 이 타입에 맞추고 메모에 학생, 친구 이름을 넣어 가드 테스트가 가리기까지 검사하게 한다

## 3. LLM 호출 (`src/server/llm/`)
```ts
export type StructuredCall = {
  purpose: 'weekly' | 'monthly' | 'vlm' | 'eval'; promptVersion: string; model: string;
  system: { text: string; cache?: boolean }[]; user: string | { image: Buffer; mediaType: string; text: string };
  jsonSchema: Record<string, unknown>; maxTokens: number; branchId?: string;
};
export type StructuredResult<T> =
  | { ok: true; data: T; runId: string; reused: boolean }
  | { ok: false; reason: 'budget' | 'api_error' | 'invalid_output'; runId: string; message: string };
export function callStructured<T>(call: StructuredCall, schema: ZodType<T>): Promise<StructuredResult<T>>
```
| 단계 | 규칙 |
|---|---|
| 해시 | `input_hash = sha256(정렬된 JSON {system, user, jsonSchema, model, promptVersion})` |
| 재사용 | 같은 해시, 버전, 모델의 `ok` 실행이 있으면 그 출력을 다시 검증해 돌려줌 (새 행 없음) |
| 한도 | 오늘(서울) `cost_usd` 합이 `getSetting('ai.dailyCostLimitUsd')` 이상이면 `blocked_budget` |
| 호출 | Anthropic SDK, cache 블록에 `cache_control`, Structured Outputs(JSON Schema). SDK가 지원하지 않으면 도구 하나를 강제하는 방식 |
| 검증, 기록 | Zod 실패 → `invalid_output`. 토큰, 비용(`config.ai.pricePerMTok`), 지연, 상태 |
- 재시도 429, 5xx 2회, 타임아웃 30초. `mock.ts`는 `NODE_ENV=test` 또는 `LLM_MODE=mock`
- `pnpm add @anthropic-ai/sdk`는 이 Phase에서 처음 한다 (변경 감시가 새 의존성으로 알림)

## 4. 주간 초안 (`src/server/intelligence/weekly/`)
| 파일 | 내용 |
|---|---|
| `prompts.ts` | `loadPrompt(version)`: `prompts/<version>.md`의 `## system`, `## output`, `## examples` 절. `next.config`의 `outputFileTracingIncludes`에 `./prompts/**` |
| `schema.ts` | `FeedbackOutput = { strength, improve, comment, uncertain }` Zod + JSON Schema |
| `build-request.ts` | `buildFeedbackRequest(input: AiStudentInput, opts?)` → system 3블록(cache) + `<teacher_memo>` 안의 입력 JSON. 버전은 `getSetting('ai.promptVersions').weekly` (기본 `feedback_v1`, 저장소에 있음) |
| `validate-ai.ts` | Phase 4 `validateFeedback` + AI 전용 검사: `number_mismatch`(입력 숫자, 차이, 메모와 주제 속 숫자만 허용), `name_included`(성명, 호칭용 이름, 친구 이름) |
| `generate.ts` | `generateWeek(scope, weekId, { studentIds? })`: 결석, 메모 없음, **승인된 학생 건너뜀**. 동시 3개. 결과를 `draft_*`에 저장하고 **강사가 이미 쓴 final_*은 지우지 않는다** (final이 비어 있을 때만 화면 칸에 초안을 채움) |
- 액션: `requestDrafts(weekId)` audit `feedback.generate`, `regenerate(draftId)`. `approve`는 Phase 4 규칙 + `source_hash`가 지금 메모, 숫자와 다르면 "메모가 바뀌었습니다" 안내
- 화면(Phase 4 주간 피드백 화면에 추가): 상단 'AI 초안 만들기', 학생별 '다시 만들기', 초안과 고친 문장 비교 보기, AI 검사 결과 (`features.ai`가 꺼지면 모두 숨김)

## 5. 월간 총평 초안 (`src/server/intelligence/monthly/`)
- `AiMonthlyInput = { grade, track, stats: { vocabAvg, homeworkRate, recordWeeks, trend }, weekly: { strength, improve }[] }`. 주간 문장은 **강사가 이름을 썼을 수 있으므로 `scrubNames`를 다시 거친다**
- `prompts/monthly_v1.md` (새 파일), 출력 `{ summary(500자 이하, 두 문단), next(50자 이하), uncertain }`
- `generateMonth(scope, classId, month)`: 승인된 월간은 덮어쓰지 않음, 강사가 쓴 final은 지우지 않음
- Phase 7 월간 화면에 'AI 초안 만들기' 추가

## 6. 손글씨 인식
1. 원고와 사진 화면에서 '사진 속 손글씨를 글자로 읽기' (Phase 5부터 '준비 중'으로 있던 체크)
2. **이름 가리기:** 사진 위에 네모를 그려 이름, 반, 번호를 가림. 가린 사본(`key_masked`)만 AI로 보냄. 가리지 않으면 읽기 버튼이 꺼짐
3. `readHandwriting(scope, assetId)` → `callStructured`(purpose `vlm`, `VLM_MODEL`, 출력 `{ text, lines, unreadable }`) → `ocr_text`. 강사가 고치면 `ocr_text_final`
- 손글씨 글은 학부모 리포트에 넣지 않는다 (강사 화면, 글 모음 검색 전용)
- 모델과 프롬프트(`prompts/handwriting_v1.md`)는 별도 진행 중인 손글씨 인식 작업의 평가 결과로 정한다

## 7. 설정과 관리자 (Phase 6 화면에 추가)
| `app_settings` key | 값 | 기본 |
|---|---|---|
| `features` | `ai: boolean` 추가 | false |
| `ai.promptVersions` | `{ weekly, monthly, handwriting }` | `config/cosmo/ai.json` |
| `ai.dailyCostLimitUsd` | number (env `DAILY_COST_LIMIT_USD`를 넘을 수 없음) | env |
- `/admin/ai`: 기능 스위치, 프롬프트 버전 선택(`prompts/`에 있는 것만), 오늘과 이번 달 비용, 하루 한도(낮추기만), 최근 오류, 금지 표현 목록(읽기 전용)
- `/admin/quality`에 'AI 초안 수정률'(draft와 final 편집 거리), 검사 실패 유형 추가
- 환경 변수: `ANTHROPIC_API_KEY`, `FEEDBACK_MODEL`, `MONTHLY_MODEL`, `VLM_MODEL`, `DAILY_COST_LIMIT_USD` (`.env.example`에 이미 있음)

## 8. eval (`eval/run.ts`)
- `pnpm eval -- --cases eval/cases/feedback.sample.jsonl --prompt feedback_v1 [--repeat 1] [--dry]` (`--dry`: 사례 수, 예상 비용만)
- 사례마다 요청 → 호출(purpose `eval`, `LLM_MODE=live`) → `validate-ai` + `expect` 검사 → `eval/results/<날짜>_<버전>.json` (입력, 출력 원문 없음)
- 월간 사례 `eval/cases/monthly.sample.jsonl` (5개), 손글씨는 손글씨 작업의 평가 세트

## 9. 테스트
| 테스트 | 확인 |
|---|---|
| `ai-input.test.ts` | 메모 속 성명, 이름+조사, 친구 이름 가림, 결과에 이름 필드 없음 |
| `validate-ai.test.ts` | number_mismatch, name_included |
| `build-request.test.ts` | system 3블록 cache, `<teacher_memo>`, 이름 없음 |
| `src/server/llm/call.test.ts` (PGlite + SDK mock) | 재사용, 한도 차단, invalid_output, 토큰과 비용 기록 |
| `weekly/generate.test.ts`, `monthly/generate.test.ts` | 건너뜀 규칙, 강사 final 보존, 승인된 것 안 덮어씀 |
| `handwriting.test.ts` | 스위치 꺼지면 거부, 가린 사본 없으면 거부 |
| `tests/guards/no-pii-to-ai.test.ts` | 건너뜀 없이 실행, 월간 입력과 VLM 요청(원본 키 없음) 검사 추가 |
| `tests/e2e/ai-off.spec.ts` | `features.ai = false`면 Phase 1~8 e2e 그대로 통과 |

## 작업 순서
| # | 작업 | 확인 |
|---|---|---|
| 1 | `/db-change`: ai_runs, 열 추가 3개 테이블 | 적용, 되돌리기 |
| 2 | SDK 추가, llm 모듈(client, mock, cost, callStructured) + 테스트 | `call.test.ts` |
| 3 | ai-input(scrubNames), fixture 갱신, 가드 | 가드 3개 실행 |
| 4 | 주간: prompts, schema, build-request, validate-ai, generate, 액션 + 테스트 | 단위 테스트 |
| 5 | 주간 피드백 화면에 AI 버튼 | `/ui-check` |
| 6 | eval `--dry`, 실제 eval (비용 확인) | `/run-eval` |
| 7 | 월간 AI 초안 + 사례 + 화면 | 단위, `/ui-check` |
| 8 | 관리자 AI 설정, 품질 지표 | `/ui-check` |
| 9 | 이름 가리기, 손글씨 인식 + 가드 | 단위, 수동 |
| 10 | e2e (ai-off 포함), 점검 에이전트(pii) | `/phase-close` |

## 완료 기준
- AI를 켜면 반 전체 초안이 생기고, 검사 실패 학생은 승인 버튼이 꺼짐
- eval: 한도 초과 0, 다른 숫자 0, 금지 표현 0, 실명 0
- 같은 입력으로 다시 만들면 API를 부르지 않음
- AI를 끄면 Phase 1~8이 그대로 동작

## 정할 것
| 항목 | 기본값 | 표시 |
|---|---|---|
| 외부 AI로 메모, 사진 보내기 | 이름 가린 메모, 가린 사본만 | **멈춤** (학원 결정) |
| 모델 (`FEEDBACK_MODEL`, `MONTHLY_MODEL`, `VLM_MODEL`) | 없음 | **멈춤** |
| 하루 비용 한도, 단가 | 5달러, 단가 비어 있음 | **멈춤** |
