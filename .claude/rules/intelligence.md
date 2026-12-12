---
paths:
  - "src/server/intelligence/**"
  - "src/server/llm/**"
  - "prompts/**"
  - "eval/**"
---
# AI 초안 규칙 (Phase 9, 선택)
- Phase 1~8에는 이 경로의 코드를 만들지 않는다 (ADR 0009)
- `src/server/intelligence/AGENTS.md`를 먼저 읽는다
- AI 입력은 `toAiInput()`만. 새 필드를 AI 입력에 넣을 때 이름, 전화번호, 학교명, 사진 URL이 아닌지 확인하고 `tests/guards/no-pii-to-ai.test.ts`가 통과하는지 본다
- 프롬프트를 고치려면 `/prompt-bump`. 기존 버전 파일은 훅이 막는다
- 실제 API 호출(`pnpm eval`)은 비용이 든다. 실행 전에 사례 수와 예상 비용을 말하고 확인을 받는다
- 출력 스키마를 바꾸면 Zod 스키마, JSON Schema, 검증 함수, 검토 화면을 함께 바꾼다
