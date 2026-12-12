# eval: AI 초안 품질 검증 (Phase 9, 선택)

Phase 1~8에서는 쓰지 않는다 (ADR 0009).

**API 비용이 든다.** 실행 전 사례 수와 예상 비용을 확인한다 (`/run-eval`).

## 파일
- `cases/*.jsonl`: 한 줄에 사례 하나. `input`(AiStudentInput), `expect`(검사 조건). 가짜 메모만
- `run.ts` (Phase 4에서 만든다): 사례마다 `buildFeedbackRequest` → LLM → `validate()` → 판정. `--prompt`, `--repeat`, `--cases`
- `results/<날짜>_<버전>.json`: 사례별 결과와 요약. 사례 원문은 넣지 않고 사례 id만

## 검사 (모두 코드 검사, 판정 모델은 쓰지 않음)
| 검사 | 기준 |
|---|---|
| 한도 | `config/cosmo/message-format.json` limits |
| 숫자 | 출력 속 숫자가 입력 numbers에 있는 값뿐 |
| 금지 표현 | `config/cosmo/banned-phrases.json` |
| 호칭 | 학생을 가리키는 말이 `{호칭}`뿐, 이름처럼 보이는 2~3글자 고유명사 없음 |
| 근거 | `expect.mustMention`의 낱말이 들어감, `expect.mustNotMention`이 없음 |
| 짧은 메모 | `expect.uncertain = true`면 uncertain이 비어 있지 않음 |

## 채택 기준
한도, 숫자, 금지 표현, 호칭 위반 0건. 근거 통과율이 이전 버전 이상.
