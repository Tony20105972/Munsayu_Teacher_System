# 0004. AI에 이름을 보내지 않고 숫자는 코드가 계산

- 상태: 확정 (스펙트럼에서 이어받음)

## 결정
- AI 입력은 이름, 전화번호, 학교명이 없는 `AiStudentInput` 타입으로만 만든다. 이름 자리는 `{호칭}`, 화면을 만들 때 코드가 이름과 조사를 붙인다
- 점수, 비율, 추이는 코드가 계산해 AI에 주고, AI 출력의 숫자가 입력과 다르면 검증 실패

## 결과
- `tests/guards/no-pii-to-ai.test.ts`를 지우거나 약화하지 않는다
- 호칭 치환 함수는 `src/server/intelligence/honorific.ts`, 조사 함수는 `src/lib/josa.ts`
