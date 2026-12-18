# 버그 기록

점검(`docs/qa/checklist.md`)에서 찾은 버그. **`node scripts/agent/qa.mjs fail`이 항목을 만들고 `fixed`가 닫는다.** 재현, 원인 줄은 에이전트가 직접 채운다. BUG-001~006은 관점별 점검 시기(레거시, `docs/qa/legacy/`)에 찾은 것이고 항목 칸은 옛 ID다.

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

## BUG-004 중간 고침(제품 결함 아님, 테스트 선택자 문제로 판명) | QA-A01

- 증상: 본사가 지점 만들기 폼을 제출하면 오류 문구도 없이 /admin/branches로 조용히 돌아가고, 지점이 DB에 실제로는 생성되지 않는다 (지점장/강사 초대도 같은 흐름이라 못 넘어감)
- 재현: `tests/qa/A.spec.ts` (qa-hq로 로그인 → `/admin/branches`에서 지점 추가 폼 제출) → URL은 `/admin/branches`로 깨끗하게 돌아가고 화면에 오류 문구도 없지만, 새 지점이 목록에 없음.
- 원인 조사(이번 세션, 임시 로그 2건 배포해 확인 후 되돌림 — `b91a393`, `7568545`):
  - 처음 가설("`requireHqAdmin`의 `notFound()`가 `errorMessage`에서 빈 문자열로 삼켜짐")은 **틀렸다.** Next 16.5.1의 `notFound()`는 `new Error("NEXT_HTTP_ERROR_FALLBACK;404")`를 던져 `.message`가 비어있지 않다 (`node_modules/next/dist/client/components/not-found.js`). 이 경로를 탔다면 `?error=NEXT_HTTP_ERROR_FALLBACK;404`가 URL에 남아야 하는데 실제로는 없다
  - Playwright로 직접 재현(`tests/qa/.debug-bug004.spec.ts`, 세션에서 삭제함)해 POST 응답을 떠 보니: 상태 200, `x-action-redirect: /login;push` — **서버 액션이 `redirect("/login")`으로 끝난다.** DB를 즉시 조회해도 `app.branches`, `app.audit_logs` 모두 새 행 없음 → 액션 코드가 실행은 됐지만 한 일이 전혀 없거나, 아예 호출되지 않은 것 중 하나
  - `getVerifiedEmail()`(`src/server/auth/session.ts`, `requireStaff`가 맨 처음 거치는 함수)와 `getCurrentStaff()`에 콘솔 로그를 심어 확인: 같은 브라우저 세션의 **GET** 요청(`/admin/branches` 페이지 로드)에서는 매번 `{"evt":"debug-bug004-staff","found":true,"active":true,"role":"hq_admin"}`이 찍히는데, 바로 뒤 **POST**(폼 제출)에서는 이 로그가 단 한 줄도 없다 — Vercel 런타임 로그에서 그 POST 요청의 `request=` ID로 다시 찾아봐도 `proxy:auth` 한 줄 말고는 아무 기록이 없다
  - `src/proxy.ts`(미들웨어)에도 로그를 심어 재확인: 같은 POST 요청에서 미들웨어의 `supabase.auth.getUser()`는 **`hasUser: true`**, 세션 쿠키(`sb-*-auth-token`)도 정상 전달됨. 즉 **미들웨어는 로그인 상태를 정확히 인식하고 통과시켰는데도**, 그 다음 단계인 `createBranchAction`(또는 그 안의 `requireRole`)이 전혀 실행되지 않은 채 `/login`으로 액션-리다이렉트가 나간다
  - 결론: 이 문제는 지점 생성 로직(`src/server/org/actions.ts`)이나 `errorMessage` 처리와 무관하다. **Next.js 서버 액션 디스패치 자체가 `createBranchAction` 핸들러에 도달하기 전에 `/login` 액션-리다이렉트를 만들어내는 것으로 보인다** (미들웨어 통과 + 인증 확인 성공 이후, 우리 코드 쪽 로그가 전혀 없는 지점에서). 가능성: ① `/login`은 앱 코드에만 있는 경로라 Next 코어가 임의로 만들 수 있는 값이 아니므로 결국 `requireStaff()`의 `redirect("/login")`이 맞되, 그 함수가 "호출되긴 했지만 우리가 심은 로그 줄보다 먼저 리다이렉트가 발생하는" 어떤 경로(예: 서버 액션 전용 별도 모듈 인스턴스/번들에 대한 콜드스타트로 `getCurrentStaff`의 `cache()`가 다른 모듈 그래프를 참조) ② 이 Next 버전(16.5.1)의 서버 액션 처리와 미들웨어의 쿠키 재작성(`NextResponse.next({request})` 2단계 패턴)이 POST에서만 다르게 맞물리는 프레임워크 쪽 동작. 둘 다 더 깊은 확인이 필요해 다음 세션으로 넘긴다
  - 다음 세션 확인 순서 제안: (1) `createBranchAction` 맨 첫 줄에 직접 로그를 심어 그마저도 안 찍히는지 확인 (지금은 `requireRole` 내부에만 심었다), (2) 같은 현상이 `inviteStaff`(스태프 초대) 같은 다른 관리자 서버 액션에서도 재현되는지 — 재현되면 지점 로직이 아니라 모든 admin 서버 액션에 공통된 프레임워크/미들웨어 문제로 범위를 넓혀야 한다, (3) `src/proxy.ts`의 쿠키 재작성 2단계 패턴(`setAll` 콜백 안에서 `response`를 다시 만드는 부분)을 Server Action 요청에서 건너뛰어 보고 재현되는지
  - 이번 세션, (1)을 확인: `createBranchAction`과 `inviteStaffAction` 맨 첫 줄(`requireRole` 호출보다 앞)에 로그를 심고, `src/proxy.ts`에도 그 POST 요청의 `next-action` 헤더값을 같이 찍게 해 배포(939e5ea)했다. QA-A01을 다시 돌려 재현한 뒤(03:10:16~03:10:36Z) Vercel 런타임 로그(`get_runtime_logs`, query "debug-bug004")를 그 구간으로 확인:
    - `POST /admin/branches` 요청의 미들웨어 로그: `{"hasUser":true,"nextAction":"0073e56e760fc672d87d0bdc9beb7082e182445c2f","contentType":"text/plain;charset=UTF-8"}` — **Next가 이 요청을 유효한 액션 ID를 가진 서버 액션으로 정확히 인식했고, 미들웨어도 로그인 상태를 정확히 통과시켰다**
    - 그런데 같은 구간 전체 로그에 `createBranchAction`의 맨 첫 줄 로그(`debug-bug004-action-entry`)가 **단 한 줄도 없다.** `requireRole`에조차 못 들어간 게 아니라, **함수 본문이 아예 시작하지 않는다**
    - `/admin/branches/page.tsx`의 폼은 `<form action={createBranchAction}>`로 직접 연결(바인딩, 클라이언트 래퍼 없음) — 흔한 클로저 바인딩 문제(예: `.bind()`로 추가 인자를 넣어 액션 ID에 인코딩하는 경우)는 아니다
    - 결론: 유효해 보이는 액션 ID가 붙어 있는데도 그 ID에 연결된 핸들러가 전혀 실행되지 않는다 — Next.js 16.5.1(이 배포)의 서버 액션 매니페스트/디스패치 쪽 문제로 범위가 더 좁혀졌다(앱 코드, 미들웨어, `requireRole`/`requireStaff` 모두 혐의에서 벗어남). 디버그 로그 3건은 되돌렸다(커밋 예정)
  - 다음 세션 확인 순서: (1) 같은 액션 ID가 빌드 산출물의 서버 액션 매니페스트(`.next/server/server-reference-manifest.json` 등)에 실제로 등록돼 있는지 배포 번들에서 확인, (2) Next 16.5.1의 알려진 서버 액션 이슈(특히 미들웨어가 모든 경로(`matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"]`)를 가로채는 구성에서의 액션 디스패치 회귀)를 체인지로그/이슈 트래커에서 찾아보기, (3) 미들웨어 matcher에서 서버 액션 POST만 제외하거나, 미들웨어가 `NextResponse.next({request})`를 두 번 호출하는 부분(코드상 `setAll` 콜백 안 + 인증 확인 뒤)을 하나로 줄여 보고 재현되는지, (4) 안 되면 Next 버전을 한 단계 내려 같은 재현 테스트로 틀렸는지 확인(버전 회귀 여부 좁히기)
  - **이번 세션, 진짜 원인을 찾았다.** 프레임워크 문제가 아니라 **테스트 코드의 선택자 문제**였다. `AdminLayout`(`src/app/(admin)/admin/layout.tsx`)의 "로그아웃" 버튼도 `<button type="submit">`이고, 이 레이아웃은 모든 `/admin/*` 페이지에서 본문보다 먼저 렌더링된다. QA-A01이 쓴 `page.click('button[type="submit"]')`는 Playwright 레거시 선택자라 엄격 모드(strict mode) 없이 DOM에서 먼저 매치되는 요소를 누르는데, 그게 매번 "로그아웃" 버튼이었다. 그래서 `signOut()`(`src/server/auth/login.ts`)이 실행돼 세션을 끊고 `redirect("/login")`으로 끝났다 — `createBranchAction`/`inviteStaffAction`은 **아예 호출되지 않았다** (그래서 그 안에 심은 로그가 한 줄도 안 찍혔다). `/admin/classes`(`createClassAction`)로도 똑같이 재현해 범위가 지점/직원에 한정되지 않고 레이아웃을 공유하는 모든 관리자 폼에 걸친 것을 확인했다. Vercel `get_runtime_errors`/`get_runtime_logs`에도 그 시간대 오류가 전혀 없었다(정상 동작이라 당연히 없었다)
  - 고치고 나니(버튼 글자로 선택자를 짚음) 지점/직원 만들기가 실제로 동작했고, 그 과정에서 **진짜 버그**를 하나 더 찾았다 → BUG-006
- 수정: 3c89041 (QA-A01/A13 선택자 수정 — `button[type="submit"]` → 버튼 글자로 짚기, `getByRole('alert')`가 Next의 route announcer와 겹치는 것도 `p[role="alert"]`로 좁힘)
- 재발 방지 테스트: tests/qa/A.spec.ts: QA-A01이 실제로 지점/지점장/강사를 만들고 중복 이름을 막는다 (이제 통과)

## BUG-006 낮음 고침 | QA-A01

- 증상: 지점 이름이 중복되면 화면 오류 문구에 SQL 원문이 그대로 나간다 (`Failed query: insert into "app"."branches" (...)`) — 관리자만 보는 화면이지만 내부 쿼리 구조가 그대로 드러난다
- 재현: BUG-004를 고쳐 QA-A01이 실제로 두 번째 지점 생성(중복 이름)까지 도달하자 `role="alert"` 문구가 SQL 원문이었다. `expect(alertText).not.toMatch(/constraint|duplicate key|syntax error|SQLSTATE/i)`로 재확인
- 원인: `src/app/(admin)/admin/branches/actions.ts`의 `errorMessage()`가 `error instanceof Error ? error.message : ...`로 아무 가공 없이 DB 오류 메시지를 그대로 돌려줬다. 같은 디렉터리의 `staff/actions.ts`는 이미 `PostgresError`의 `constraint_name`을 사람이 읽을 문장으로 매핑하고 있었는데(`DB_CONSTRAINT_MESSAGES`), `branches/actions.ts`에는 이 처리가 없었다
- 수정: 3c89041 — `staff/actions.ts`와 같은 패턴으로 `branches_name_unique` 제약을 "이미 있는 지점 이름입니다."로 매핑
- 재발 방지 테스트: tests/qa/A.spec.ts: QA-A01이 중복 지점 이름 오류 문구에 SQL 키워드가 없는지 확인

## BUG-005 높음 고침 | QA-A13

- 증상: 주간 피드백/내보내기 화면 주차 선택 상자가 주소 주차 대신 오늘 기준 주차 표시, 바꾸면 /t/record로 튕김 (ClassWeekBar가 /t/record 하드코딩)
- 재현: 코드 검사로 먼저 확인(`src/components/teacher/ClassWeekBar.tsx`가 `/^\/t\/record\/([^/]+)/`만 읽음), `tests/qa/A.spec.ts`의 QA-A13으로 재확인 — qa-teacher로 `/t/review/<주차1>`에 들어가 주차 선택 상자에서 주차2를 고르면 `/t/review/<주차2>`가 아니라 `/t/record`로 이동했다. `/t/send`도 같았다
- 원인: `ClassWeekBar`가 현재 경로에서 주차 ID를 꺼낼 때 `/t/record/`로 시작하는지만 보고, 주차를 바꾸는 링크도 항상 `/t/record/${weekId}`로 만들었다. `/t/review`, `/t/send` 화면에서는 주소의 주차를 못 읽어 오늘 기준 주차를 보여 주고, 주차를 바꾸면 지금 보던 화면과 무관하게 `/t/record`로 튕겼다
- 수정: 7d0ce41 — `record|review|send` 세 구간을 모두 인식해 지금 구간 안에서 주차를 옮기도록 고침
- 재발 방지 테스트: tests/qa/A.spec.ts: QA-A13 주간 피드백, 내보내기 화면에서 주차를 바꿔도 같은 화면에 머문다

## BUG-007 높음 고침 | QA-S01

- 증상: 로그인 링크 검증이 실패해도 브라우저에 남은 다른 계정 세션으로 들어감 (커밋 표기 BUG-S01-001)
- 재현: 본사 계정으로 로그인된 브라우저에서 막 초대된 강사의 첫 로그인 링크를 열면 검증이 조용히 실패하고 본사 화면(/admin)에 머문다. 맥에서 qa:dev와 curl 쿠키 파일로 확인 (2026-12-18 세션 11)
- 원인: `src/app/auth/callback/route.ts`가 verifyOtp, exchangeCodeForSession의 오류를 버리고 그대로 getUser()를 불러, 남아 있던 다른 사람의 세션을 로그인 성공처럼 썼다
- 수정: 6064a31
- 재발 방지 테스트: /auth/callback: 검증 실패 시 남은 세션으로 넘어가지 않는다

## BUG-008 높음 열림 | QA-S02

- 증상: 수업 기록(/t/record/<weekId>) 화면에 학생 카드가 하나도 안 뜸(빈 화면). 원인: 점검반1 독해반 학생 8명의 enrollments.start_date가 모두 2026-12-17(수)인데, 현재 실제 주(class_weeks.date=2026-12-14, 월요일 기준 '12월 2주차')로 들어가면 getWeekBoard의 enrolledStudents가 주 시작일(월요일)과 enrollment 시작일을 비교해 그 주를 '등록 전'으로 보고 학생을 모두 빼버리는 것으로 보임(주 중간에 등록한 학생도 그 주엔 전혀 안 보임). 수업 기록, 피드백, 어휘 점수 입력 등 S02 전체 흐름이 이 때문에 막힘
- 재현: qa-teacher@cosmo.test로 /t/record 방문 → 현재 실제 주(12월 2주차, class_weeks.date=2026-12-14)로 자동 이동 → 학생 카드 영역이 비어 있음(점검반1 독해반 학생 8명의 enrollments.start_date는 모두 2026-12-17)
- 원인: 재확인한 결과 getWeekBoard의 날짜 비교(`lte(enrollments.startDate, week.date)`)는 올바른 동작이었다(src/server/lessons/board.test.ts의 "등록일 이후 학생만" 테스트가 이미 이 의미를 고정). 실제 원인은 `scripts/qa/seed.ts`: enrollments.startDate를 반 요일과 무관하게 `todayIso()`(시드를 돌린 바로 그 날)로 넣어서, 반 요일(월요일)의 가장 최근 지난 모임날(class_weeks.date)보다 등록일이 늦어지는 경우가 생김 → "이번 주" 기본 화면이 그 모임날을 가리키는 한 해당 반의 학생 전원이 '등록 전'으로 빠짐. 명단 올리기(운영 경로, src/server/roster/import/apply.ts)는 이미 같은 문제를 피하려고 `defaultEnrollmentStartDate(weekday, today)`를 쓰는데 점검 시드만 그 함수를 안 썼다. 곁들여 classWeeks(결석 기록용)도 반 요일과 무관한 날짜로 만들어져 있어 같은 종류 문제가 될 수 있었음
- 수정: scripts/qa/seed.ts가 defaultEnrollmentStartDate(반 요일, todayInSeoul())로 등록일을, classDatesAround로 결석 기록용 class_weeks 날짜를 계산하게 바꿈. 더불어 재시드 때 media_assets를 class_weeks보다 먼저 안 지우던 것과, 지점 소속인데 QA_ACCOUNTS 이메일 목록에 없는 강사 계정을 안 지우던 것도 같은 파일에서 발견해 고침(둘 다 재시드를 막던 외래 키 오류)
- 재발 방지 테스트: 앱 코드는 바뀌지 않아 vitest 테스트는 추가하지 않음. 재발 방지 확인은 QA 자체 루프: `pnpm qa:seed` 뒤 `pnpm qa:try "QA-S02 \[1/"`, `"QA-S02 \[2/"`가 통과(학생 카드가 뜨고 메모 저장됨)하는 것으로 확인함

## BUG-009 중간 열림 | QA-S02

- 증상: 원고와 사진 화면의 학생/과제 select가 label과 연결 안 돼(htmlFor 없음) getByLabel이 끝내 못 찾고 타임아웃
- 재현: qa-teacher@cosmo.test로 /t/photos 방문 → "학생 (반 전체 자료는 비워 두기)" 라벨로 select를 찾으면(getByLabel, 접근성 트리로 보는 모든 방법이 같음) 30초 타임아웃. 화면은 정상으로 보이지만 라벨과 입력칸이 프로그램적으로 연결돼 있지 않아 스크린 리더 사용자도 같은 문제를 겪음
- 원인: src/components/teacher/PhotosBoard.tsx의 "학생"/"과제" select와 "첨삭 원문" textarea가 `<label>`을 같은 자리에 형제로만 두고 `htmlFor`/`id` 연결이 없었음(FeedbackReviewScreen.tsx, StudentCard.tsx 등 다른 화면은 이미 htmlFor로 연결하는 관례를 따름 — 이 화면만 빠뜨림)
- 수정: 세 군데(학생 select id="photo-student", 과제 select id="photo-assignment", 첨삭 원문 textarea id="photo-correction-notes")에 htmlFor/id를 맞춰 넣음
- 재발 방지 테스트: tests/qa/S02-weekly-report.spec.ts의 기존 [3/8] 단계가 getByLabel로 이 select를 쓰고 있어, 그 단계가 통과하면 재발하지 않았다는 뜻. 단위 테스트로는 따로 추가하지 않음(마크업 접근성 속성이라 e2e 쪽이 더 직접적인 재발 방지 테스트)

## BUG-010 중간 열림 | QA-S02

- 증상: 학생/과제 select 접근성 고친 뒤 재시도하면 사진 올리기 단계에서 '사진 1장을 올렸습니다' 문구가 5초 안에 안 뜸(원인 미확인)
- 재현: `pnpm qa:seed` 뒤 `pnpm qa:try "QA-S02 \[3/"` (맥 개발 서버). BUG-009를 고친 뒤라 학생 select는 정상 선택됨 → "첨삭본"/"2 첨삭" 선택 → 학생 "김하준" 선택 → `fixture/photo-correction.sample.jpg` 업로드 → `expect(getByText(/사진 1장을 올렸습니다/)).toBeVisible()`가 5초 타임아웃으로 실패. 다음 세션에서: 업로드가 실제로 느린지(5초 기준이 너무 빡빡한지), 아니면 실패해서 메시지 자체가 안 뜨는지부터 가른다(네트워크 탭/서버 액션 로그, `requestUploadTargetsAction`/`finalizeUploadAction` 확인)
- 원인:
- 수정:
- 재발 방지 테스트:
