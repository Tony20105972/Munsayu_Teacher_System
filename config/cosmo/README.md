# config/cosmo

코드에 두지 않는 값. 시작할 때 `src/server/config`가 Zod로 검증한다 (Phase 1).

| 파일 | 내용 | 바꿀 때 |
|---|---|---|
| `message-format.json` | 문자 문안, 한도, 빈 값 문구, 고정 문구 | **사용자 확인** (훅이 묻는다) |
| `banned-phrases.json` | 금지 표현 | 추가는 자유, 삭제는 확인 |
| `classday-export.json` | 엑셀 열 매핑 | 클래스데이 양식과 대조 |
| `share.json` | 링크 유효기간, 토큰 길이, 리포트 주소 | |
| `report-sections.json` | 리포트 구역 순서, 숨김 조건 | 사양 문서와 함께 |
| `ai.json` | 프롬프트 버전, 출력 한도, 단가 | `/prompt-bump` |
| `classday-recipient-template.xlsx` | 클래스데이 원본 수신자 양식 | **사용자가 넣는다 (아직 없음)** |
