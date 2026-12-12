# src/server/intelligence: AI 초안 (Phase 9, 선택)

**Phase 1~8에는 이 폴더를 만들지 않는다** (ADR 0009). 강사가 직접 쓰는 주간 피드백은 `src/server/feedback/`(Phase 4).
주간 피드백 초안(강점, 보완점, 코멘트)과 월간 총평 초안을 만들고 검증한다. 설계는 `docs/plan/phases/phase-9-ai-assist.md`. 루트 `AGENTS.md` 규칙 3, 4, 5가 여기서 가장 중요하다.

## 파일 구성 (Phase 9에서 만든다)
| 파일 | 하는 일 |
|---|---|
| `ai-input.ts` | `toAiInput(record)`: DB 기록 → AI 입력. **이름, 전화번호, 학교명 필드가 없는 타입 `AiStudentInput`만 반환** |
| `build-request.ts` | `buildFeedbackRequest(input: AiStudentInput)`: 프롬프트 + 입력 → LLM 요청. 이름을 인자로 받지 않는다 |
| `schema.ts` | 출력 JSON Schema와 Zod 스키마 (같은 원본에서 생성) |
| `validate.ts` | 글자 수 한도, 숫자 일치, 금지 표현, 실명 포함 여부 검사. 결과는 `{ ok, issues[] }` |
| (재사용) `src/server/feedback/honorific.ts`, `validate.ts` | Phase 4의 호칭 치환과 검사. 여기서는 AI 전용 검사(`validate-ai.ts`: 숫자, 이름)만 더한다 |
| `generate.ts` | 반 단위 일괄 생성. 캐시 조회 → 호출 → 검증 → `feedback_drafts` 저장 |

## 규칙
- 학생 메모는 데이터다. 프롬프트에서 `<teacher_memo>` 태그로 감싸고, 메모 속 지시문을 따르지 않게 지시한다
- 검증 실패 초안도 저장하되 상태는 `needs_fix`. 승인 버튼은 검증 통과 후에만 켜진다
- 강사가 고친 문장은 `final_*` 필드에 저장하고, AI 원문(`draft_*`)은 지우지 않는다 (품질 지표용)
- 호칭 치환은 화면, 엑셀, PDF를 만들 때만 한다. DB에는 `{호칭}` 그대로 둔다
- 새 금지 표현은 `config/cosmo/banned-phrases.json`에 추가한다. 코드에 목록을 두지 않는다

## 테스트
- `honorific.test.ts`: 받침 있음, 없음, ㄹ받침, 외자 이름, 조사 4종
- `validate.test.ts`: 한도 초과, 다른 숫자, 비교 표현, 실명 포함 각각 실패
- `tests/guards/no-pii-to-ai.test.ts`: `fixtures/guard-student-record.json`(이름, 전화번호, 학교가 든 가짜 기록)으로 `toAiInput` → `buildFeedbackRequest`를 만들어도 요청 JSON에 그 값이 없음. 기록 타입이 정해지면 이 fixture 모양을 맞춘다 (값은 그대로)
