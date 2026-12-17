# 버그 기록

점검(`docs/qa/checklist.md`)에서 찾은 버그. **`node scripts/agent/qa.mjs fail`이 항목을 만들고 `fixed`가 닫는다.** 재현, 원인 줄은 에이전트가 직접 채운다.

- 등급: **높음** 학부모에게 잘못된 정보가 나감, 다른 반 데이터가 보임, 발송이 안 됨, 개인정보가 샘 / **중간** 흐름이 막히지만 우회할 수 있음 / **낮음** 문구, 배치
- 상태: 열림 → 고침 (커밋과 재발 방지 테스트가 있어야 닫힌다), 또는 보류 (사람 결정이 필요하거나 한 세션에 못 고침)
- 학생 이름, 전화번호, 메모 원문, 운영 주소의 토큰을 적지 않는다. 공개 저장소다

## BUG-001 높음 고침 | QA-E02

- 증상: 클래스데이 주간 엑셀 내려받기가 미리보기에서 500 (양식 파일이 배포 묶음에 없는 것으로 추정)
- 재현: `tests/qa/E.spec.ts` (qa-teacher2로 로그인 후 `/t/send/<weekId>/export` 요청) → 미리보기에서 500. Vercel 런타임 로그: `Error: File not found: config/cosmo/classday-recipient-template.xlsx`
- 원인: `src/server/export/xlsx.ts`의 `writeClassdayXlsx`가 `workbook.xlsx.readFile(exportConfig.templateFile)`로 변수 경로(설정값)를 런타임에 읽는다. Next의 Output File Tracing(`@vercel/nft`)은 `import`/`require`와 리터럴 경로의 `fs` 호출만 정적으로 찾아 번들에 넣는데, 이 경로는 JSON 설정에서 온 변수라 못 찾아 `config/cosmo/classday-recipient-template.xlsx`가 배포 번들(`/var/task`)에서 빠졌다
- 수정: 08a6705
- 재발 방지 테스트: tests/qa/E.spec.ts: 클래스데이 주간 엑셀을 미리보기에서 내려받으면 성공한다

## BUG-002 중간 열림 | QA-E03

- 증상: 저장소에 함수 실행 지역을 고정하는 설정 파일이 없다 (vercel.json, vercel.ts, next.config.ts, 라우트의 preferredRegion 모두 없음). 이전 성능 조사(docs/perf/baseline.md)에서 함수 지역(icn1)과 Supabase 지역(도쿄)이 다르다고 이미 확인됨
- 재현: `grep -rn "regions\|preferredRegion\|hnd1" next.config.ts src/ vercel.json vercel.ts` 결과 0건 (vercel.json, vercel.ts 파일 자체가 없음). `tests/qa/E.spec.ts`에 저장소 설정 검사 추가해 확인
- 원인: Vercel 프로젝트를 만들 때 함수 지역을 지정하지 않아 기본값(icn1)으로 배포됐고, 이를 코드(설정 파일)로 고정하는 작업이 빠져 있었다. 대시보드에서 바꿔도 코드가 없으면 다음에 설정을 지웠다가 새로 만들 때 다시 기본값으로 돌아간다
- 수정: vercel.json을 새로 만들어 `"regions": ["hnd1"]`로 고정 (커밋 예정)
- 재발 방지 테스트: tests/qa/E.spec.ts: vercel.json이 존재하고 regions가 ["hnd1"]이다
