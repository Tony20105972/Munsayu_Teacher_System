---
name: run-eval
description: AI 피드백 품질 검증을 실행할 때 사용한다. API 비용이 들기 때문에 사례 수와 예상 비용을 먼저 알리고 확인을 받는다.
---
# eval 실행

1. 사례 파일을 정한다 (기본 `eval/cases/feedback.sample.jsonl`). 사례 수 × 반복 수 × 버전 수로 호출 수를 계산한다
2. 예상 비용을 `config/cosmo/ai.json`의 단가로 계산해 사용자에게 알리고 **확인을 받는다**
3. `pnpm eval -- --cases <파일> --prompt <버전> --repeat 1`
4. 결과는 `eval/results/<날짜>_<버전>.json`에 저장된다. 표로 요약: 사례별 통과, 실패 이유
5. 실패 사례는 원인을 분류한다: 프롬프트, 검증 규칙, 사례 자체 문제
6. 결과 요약을 진행표 기록 절에 남긴다 (사례 원문은 남기지 않음)
