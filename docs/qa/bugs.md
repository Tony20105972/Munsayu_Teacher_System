# 버그 기록

점검(`docs/qa/checklist.md`)에서 찾은 버그. **`node scripts/agent/qa.mjs fail`이 항목을 만들고 `fixed`가 닫는다.** 재현, 원인 줄은 에이전트가 직접 채운다.

- 등급: **높음** 학부모에게 잘못된 정보가 나감, 다른 반 데이터가 보임, 발송이 안 됨, 개인정보가 샘 / **중간** 흐름이 막히지만 우회할 수 있음 / **낮음** 문구, 배치
- 상태: 열림 → 고침 (커밋과 재발 방지 테스트가 있어야 닫힌다), 또는 보류 (사람 결정이 필요하거나 한 세션에 못 고침)
- 학생 이름, 전화번호, 메모 원문, 운영 주소의 토큰을 적지 않는다. 공개 저장소다

## BUG-001 높음 열림 | QA-E02

- 증상: 클래스데이 주간 엑셀 내려받기가 미리보기에서 500 (양식 파일이 배포 묶음에 없는 것으로 추정)
- 재현: `tests/qa/E.spec.ts` (qa-teacher2로 로그인 후 `/t/send/<weekId>/export` 요청) → 미리보기에서 500. Vercel 런타임 로그: `Error: File not found: config/cosmo/classday-recipient-template.xlsx`
- 원인: `src/server/export/xlsx.ts`의 `writeClassdayXlsx`가 `workbook.xlsx.readFile(exportConfig.templateFile)`로 변수 경로(설정값)를 런타임에 읽는다. Next의 Output File Tracing(`@vercel/nft`)은 `import`/`require`와 리터럴 경로의 `fs` 호출만 정적으로 찾아 번들에 넣는데, 이 경로는 JSON 설정에서 온 변수라 못 찾아 `config/cosmo/classday-recipient-template.xlsx`가 배포 번들(`/var/task`)에서 빠졌다
- 수정: `next.config.ts`에 `outputFileTracingIncludes`로 `/t/send/*/export` 라우트에 양식 파일을 직접 넣음
- 재발 방지 테스트: `tests/qa/E.spec.ts` (흐름 — 미리보기에서 실제로 내려받아 확인)
