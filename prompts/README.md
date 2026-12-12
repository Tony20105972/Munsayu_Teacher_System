# 프롬프트 (Phase 9, 선택)

Phase 1~8에서는 쓰지 않는다 (ADR 0009). `feedback_v1.md`는 Phase 9용으로 미리 둔 초안이다.

- 파일 이름: `<용도>_v<번호>.md` (`feedback_v1.md`, `monthly_v1.md`). **한 번 쓴 버전은 고치지 않는다** (훅이 막음). 바꿀 때는 `/prompt-bump`
- 사용 중인 버전은 `config/cosmo/ai.json`의 `promptVersions`
- 파일 구조: 머리말(날짜, 변경 이유) → `## system` (고정, 캐싱 대상) → `## output` (출력 규칙) → `## examples` (고정)
- 학생별 입력은 프롬프트 파일에 넣지 않는다. `build-request.ts`가 맨 뒤에 붙인다
- 예시에 실제 학생 이름, 실제 메모를 쓰지 않는다
