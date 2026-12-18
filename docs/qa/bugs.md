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

## BUG-002 중간 고침 | QA-E03

- 증상: 저장소에 함수 실행 지역을 고정하는 설정 파일이 없다 (vercel.json, vercel.ts, next.config.ts, 라우트의 preferredRegion 모두 없음). 이전 성능 조사(docs/perf/baseline.md)에서 함수 지역(icn1)과 Supabase 지역(도쿄)이 다르다고 이미 확인됨
- 재현: `grep -rn "regions\|preferredRegion\|hnd1" next.config.ts src/ vercel.json vercel.ts` 결과 0건 (vercel.json, vercel.ts 파일 자체가 없음). `tests/qa/E.spec.ts`에 저장소 설정 검사 추가해 확인
- 원인: Vercel 프로젝트를 만들 때 함수 지역을 지정하지 않아 기본값(icn1)으로 배포됐고, 이를 코드(설정 파일)로 고정하는 작업이 빠져 있었다. 대시보드에서 바꿔도 코드가 없으면 다음에 설정을 지웠다가 새로 만들 때 다시 기본값으로 돌아간다
- 수정: aef8221
- 재발 방지 테스트: tests/qa/E.spec.ts: vercel.json이 함수 실행 지역을 hnd1(도쿄)로 고정한다

## BUG-003 낮음 고침 | QA-E07

- 증상: 점검 DB(`__drizzle_migrations`)에 0005_clammy_terrax, 0006_medical_lorna_dane 두 마이그레이션 기록이 없음 (적용 기록 5개뿐, drizzle/에는 7개 파일). 다만 두 마이그레이션은 같은 체크 제약을 걸었다 되돌리는 내용이라 현재 적용된 제약(0000 버전)과 끝 상태가 같아, 지금 화면 동작에는 영향이 없다
- 재현: `tests/qa/E.spec.ts`에 추가한 검사(아래)로 drizzle/meta/_journal.json의 항목 수(7)와 점검 DB `app."__drizzle_migrations"` 행 수(5)가 다름을 확인
- 원인: 2026-12-16 커밋 6ca4f8f(강사 초대 지점 선택 제외)와 a66eebe(되돌림)에서 마이그레이션 0005, 0006을 만들고 저장소에 커밋했지만, 점검 DB(운영과 같은 프로젝트, 아직 실제 데이터 없음)에는 `pnpm db:migrate`를 돌리지 않고 Phase 5.5 점검으로 넘어갔다
- 수정: ae49d2a
- 재발 방지 테스트: tests/qa/E.spec.ts: 점검 DB에 적용된 마이그레이션 수가 drizzle/meta/_journal.json의 항목 수와 같다

## BUG-004 중간 열림 | QA-A01

- 증상: 본사가 지점 만들기 폼을 제출하면 오류 문구도 없이 /admin/branches로 조용히 돌아가고, 지점이 DB에 실제로는 생성되지 않는다 (지점장/강사 초대도 같은 흐름이라 못 넘어감)
- 재현: `tests/qa/A.spec.ts` (qa-hq로 로그인 → `/admin/branches`에서 지점 추가 폼 제출) → URL은 `/admin/branches`로 깨끗하게 돌아가고 화면에 오류 문구도 없지만, 새 지점이 목록에 없음. 미리보기 DB를 직접 조회(`select * from app.branches order by created_at desc`)해도 새 행이 없어 서버 액션이 실제로는 아무것도 저장하지 않은 것으로 확인됨. Vercel 런타임 로그(`get_runtime_logs`, 같은 시간대)에도 오류 기록이 없어 어딘가에서 예외가 조용히 삼켜지는 것으로 보임
- 원인(확인 필요, 다음 세션에서 이어서): `src/app/(admin)/admin/branches/actions.ts`의 `createBranchAction`이 `try { await createBranch(...) } catch (error) { failure = errorMessage(error) }` 뒤 `if (failure) redirect(...)`로만 오류를 보여 주는데, 이 `errorMessage`는 `staff/actions.ts`와 달리 `PostgresError`의 `constraint_name`을 가로채는 처리가 없어 `error instanceof Error ? error.message : "오류가 발생했습니다."`만 쓴다. `error.message`가 빈 문자열이거나 falsy인 예외(예: Next.js `notFound()`가 던지는 제어 흐름용 예외)가 여기서 던져지면 `failure`가 `""`/`null`로 평가돼 `if (failure)` 분기를 타지 않고 그대로 성공한 것처럼 `redirect("/admin/branches")`로 빠진다 — 같은 이름 중복(`branches_name_unique`) 오류도 이 `errorMessage`가 원문 그대로 보여줄 위험이 있어 (C04와도 겹침) 함께 고쳐야 한다. 다음 세션에서 `requireHqAdmin`이 실제로 `notFound()`를 던지는지, 아니면 다른 예외(예: `audit()` 내부 오류)인지 서버 로그/디버그 출력으로 먼저 확정할 것
- 수정:
- 재발 방지 테스트: tests/qa/A.spec.ts (현재는 재현 테스트라 실패 상태 — 고치면 통과해야 함)
