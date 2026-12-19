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

## BUG-008 높음 고침 | QA-S02

- 증상: 수업 기록(/t/record/<weekId>) 화면에 학생 카드가 하나도 안 뜸(빈 화면). 원인: 점검반1 독해반 학생 8명의 enrollments.start_date가 모두 2026-12-17(수)인데, 현재 실제 주(class_weeks.date=2026-12-14, 월요일 기준 '12월 2주차')로 들어가면 getWeekBoard의 enrolledStudents가 주 시작일(월요일)과 enrollment 시작일을 비교해 그 주를 '등록 전'으로 보고 학생을 모두 빼버리는 것으로 보임(주 중간에 등록한 학생도 그 주엔 전혀 안 보임). 수업 기록, 피드백, 어휘 점수 입력 등 S02 전체 흐름이 이 때문에 막힘
- 재현: qa-teacher@cosmo.test로 /t/record 방문 → 현재 실제 주(12월 2주차, class_weeks.date=2026-12-14)로 자동 이동 → 학생 카드 영역이 비어 있음(점검반1 독해반 학생 8명의 enrollments.start_date는 모두 2026-12-17)
- 원인: 재확인한 결과 getWeekBoard의 날짜 비교(`lte(enrollments.startDate, week.date)`)는 올바른 동작이었다(src/server/lessons/board.test.ts의 "등록일 이후 학생만" 테스트가 이미 이 의미를 고정). 실제 원인은 `scripts/qa/seed.ts`: enrollments.startDate를 반 요일과 무관하게 `todayIso()`(시드를 돌린 바로 그 날)로 넣어서, 반 요일(월요일)의 가장 최근 지난 모임날(class_weeks.date)보다 등록일이 늦어지는 경우가 생김 → "이번 주" 기본 화면이 그 모임날을 가리키는 한 해당 반의 학생 전원이 '등록 전'으로 빠짐. 명단 올리기(운영 경로, src/server/roster/import/apply.ts)는 이미 같은 문제를 피하려고 `defaultEnrollmentStartDate(weekday, today)`를 쓰는데 점검 시드만 그 함수를 안 썼다. 곁들여 classWeeks(결석 기록용)도 반 요일과 무관한 날짜로 만들어져 있어 같은 종류 문제가 될 수 있었음
- 수정: c998b02
- 재발 방지 테스트: pnpm qa:seed 뒤 qa:try QA-S02 [1/8],[2/8] 통과로 확인(학생 카드가 뜨고 메모 저장됨)

## BUG-009 중간 고침 | QA-S02

- 증상: 원고와 사진 화면의 학생/과제 select가 label과 연결 안 돼(htmlFor 없음) getByLabel이 끝내 못 찾고 타임아웃
- 재현: qa-teacher@cosmo.test로 /t/photos 방문 → "학생 (반 전체 자료는 비워 두기)" 라벨로 select를 찾으면(getByLabel, 접근성 트리로 보는 모든 방법이 같음) 30초 타임아웃. 화면은 정상으로 보이지만 라벨과 입력칸이 프로그램적으로 연결돼 있지 않아 스크린 리더 사용자도 같은 문제를 겪음
- 원인: src/components/teacher/PhotosBoard.tsx의 "학생"/"과제" select와 "첨삭 원문" textarea가 `<label>`을 같은 자리에 형제로만 두고 `htmlFor`/`id` 연결이 없었음(FeedbackReviewScreen.tsx, StudentCard.tsx 등 다른 화면은 이미 htmlFor로 연결하는 관례를 따름 — 이 화면만 빠뜨림)
- 수정: c998b02
- 재발 방지 테스트: tests/qa/S02-weekly-report.spec.ts [3/8]이 getByLabel로 학생 select를 찾아 통과

## BUG-010 중간 고침 | QA-S02

- 증상(처음): 학생/과제 select 접근성 고친 뒤 재시도하면 사진 올리기 단계에서 '사진 1장을 올렸습니다' 문구가 5초 안에 안 뜸(원인 미확인)
- 이번 세션 확인: `pnpm qa:seed`로 재시드 뒤 `pnpm qa:try "QA-S02 \[3/"`는 바로 통과(11.6초, 메시지도 제때 뜸). 그 전 실패는 여러 번 재시도하며 쌓인 "방금 올린 사진" 더미 데이터 때문에 `getByRole('button', { name: '첨삭본' })`가 그 더미 사진의 접근성 이름("첨삭본 ...")과도 겹쳐 strict mode 위반으로 먼저 죽은 것(제품 결함도 테스트 선택자 문제도 아니고, 반복 재시도로 쌓인 테스트 데이터 때문 — BUG-004와 다른 유형). [3/8]은 이제 안정적으로 통과함
- 이어서 [4/8]을 돌리며 테스트 코드(제품 아님) 버그 2개를 찾아 고침:
  1. `tests/qa/helpers/measure.ts`의 `measure()`가 `timed()` 안에서 호출될 때, `/t/review`의 서버 `redirect()`로 `/t/review/[weekId]`로 넘어가는 전환 중간에 `page.evaluate`를 불러 "Execution context was destroyed" 로 죽음. 이동이 가라앉을 때까지 기다렸다가 한 번 다시 시도하도록 고침
  2. `tests/qa/S02-weekly-report.spec.ts` [4/8]의 문자 미리보기 확인이 `autosave()`가 저장 액션의 POST만 기다리고 그 뒤 이어지는 `router.refresh()`(화면에 실제 반영)는 안 기다려서, 아직 안 바뀐 미리보기 텍스트를 읽어 실패. 고정 `.innerText()` 대신 `expect(locator).toContainText()`로 폴링하도록 고침
- 두 가지를 고친 뒤 [4/8]을 다시 돌리면: "강점" 다음 "보완점" 입력 칸(`#feedback-improve`)의 자동저장이 `autosave()`의 10초 타임아웃 안에 POST 응답이 안 와 실패(연속 4번째). `.next/dev/logs/next-development.log`에 그 구간 `action:saveFeedback`(타이밍 로그 없음, `approveAction`만 `runWithTiming`을 씀) 쪽 에러나 느림의 흔적이 없음 — 서버가 못 받았는지, 응답이 유실됐는지, 단순 변덕(dev 서버 부하)인지 못 갈랐음. 5분/3번 규칙에 걸려 보류
- 원인: (사진 업로드 메시지 지연 부분) 재시드로 재현 안 됨 — 반복 재시도로 쌓인 테스트 데이터 때문으로 보임, 제품 결함 아님. (강점 다음 보완점 자동저장 타임아웃 부분) 미확인
- **다음 세션 먼저 확인**: BUG-012(QA-S03, 같은 학생 전환 루프, 같은 증상)를 조사하며 원인을 찾았다 — 테스트의 `page.waitForURL(/[?&]student=/)`가 느슨해 다음 학생 네비게이션이 끝나기 전에 이전 학생 페이지에 입력을 채워 autosave가 전혀 안 나가는 것(제품 결함 아님, `docs/qa/bugs.md`의 BUG-012 항목과 `tests/qa/S03-edge-week.spec.ts` 수정 참고). `tests/qa/S02-weekly-report.spec.ts:186`에도 똑같은 패턴이 있어(`grep`으로 확인만 하고 이번 세션엔 안 고침) 같은 원인일 가능성이 높다 — BUG-012와 같은 방식(클릭 전에 href에서 학생 id를 읽어 그 id로 바뀔 때까지 기다리기)으로 먼저 시도
- 수정: 67ba4ff
- 재발 방지 테스트: QA-S02 [4/8]: pnpm qa:try로 신선한 qa:seed 뒤 2회 연속 통과(55.2초, 55.5초) 확인

## BUG-011 중간 보류 | QA-S03

- 증상: 링크 취소 UI 없음: revokeShareLink(src/server/report/tokens.ts)는 있으나 teacher(/t/send)나 admin 화면 어디에도 이를 호출하는 버튼/서버 액션이 없음. 강사가 실수로 보낸 링크를 직접 끊을 방법이 production에 없음(주석은 '강사가 직접 할 때만'이라 쓰여 있으나 구현 안 됨). 만료 화면 자체(/r/[token], config/cosmo/message-format.json의 expired 문구)는 정상 동작 확인 예정
- 재현: `grep -rn "revokeShareLink" src`로 보면 정의부(src/server/report/tokens.ts:56)만 있고 호출부가 자기 자신 외에 없음. `/t/send/[weekId]`, admin 화면 어디에도 "취소"/"revoke" 관련 버튼 없음(docs/spec/teacher-screens.md에도 명시 안 됨)
- 원인: 애초에 구현되지 않음(서버 함수만 먼저 만들어 두고 화면 연결이 빠짐) — 버그라기보다 미완성 기능
- 수정: 이번 Phase(5.5)는 "하지 않는 것: 새 기능, 화면 개편"이라 여기서 만들지 않음. docs/plan/backlog.md에 적어 화면 설계가 필요한 다음 Phase(6 관리자 화면 또는 /t/send 개선)로 넘김. QA-S03의 "링크 취소 후 만료 화면" 단계는 revokedAt을 DB에 직접 세팅해 /r/[token]의 만료 화면 렌더링만 확인(취소 버튼 클릭 자체는 범위 밖으로 둠)
- 재발 방지 테스트: tests/qa/S03-edge-week.spec.ts의 만료 화면 단계. 실제 취소 UI가 생기면 그 버튼 클릭으로 바꿔야 함

## BUG-012 중간 고침(제품 결함 아님, 테스트의 느슨한 waitForURL 때문으로 판명) | QA-S03

- 증상: 주간 피드백에서 학생을 1명(강민서, 모든 칸 저장 성공) 쓴 뒤 다음 학생(윤도현)으로 넘어가면 autosave POST가 서버에 전혀 안 옴(10초 타임아웃). qa-dev.log 확인: 2번째 학생 GET 이동만 찍히고 그 뒤 POST 없음. BUG-010과 같은 계열(학생 전환 시 자동저장 꼬임)이나 BUG-010의 최신 메모는 '사진 올리기 strict-mode, 테스트 데이터 누적' 쪽으로 결론 났던 것과는 다른 증상
- 재현: qa-teacher2@cosmo.test로 QA-S03 [4/7] 실행(tests/qa/S03-edge-week.spec.ts). 1번째 학생(강민서) strength/improve/comment 3칸 모두 POST 200 성공(각 1.2~1.7초, qa-dev.log reqId 추적). 그 직후 2번째 학생(윤도현, student=0c5be561...)으로 GET 이동은 찍히지만(844ms, 200) 그 뒤 saveFeedbackAction POST가 qa-dev.log에 전혀 안 나타남 → autosave()의 waitForResponse가 10초 뒤 타임아웃
- 원인 조사(이번 세션): `page.on('console'/'pageerror'/'requestfailed')`와 `#feedback-strength`의 현재 값을 찍는 임시 로그를 붙여 재현(세션 끝에 되돌림). reqId로 qa-dev.log와 브라우저 콘솔 로그를 맞춰 보니:
  - 1번째 학생(강민서)의 strength/improve/comment 저장 3번은 각각 POST(저장) → GET(그 `.then(() => router.refresh())`가 만드는 리프레시) 쌍으로 깔끔하게 끝남
  - 그 직후 2번째 학생(윤도현) 링크를 누르면 실제 네비게이션(새 GET)이 뜨기까지 수백 ms가 걸리는데, 테스트의 `await page.waitForURL(/[?&]student=/)`는 **느슨한 정규식**이라 아직 안 바뀐(강민서의) 이전 URL에도 이미 `student=`가 들어 있어 **그 자리에서 바로 통과해 버린다.** 그래서 다음 줄의 `#feedback-strength` 채우기가 아직 화면에 남아 있는 **강민서의** input을 대상으로 실행됨
  - `FEEDBACK_STUDENTS` 전원에게 같은 상수(`STRENGTH`/`IMPROVE`/`COMMENT`)를 채우는 테스트라, 그 input은 이미 직전 저장으로 `STRENGTH`와 같은 값이어서 `.fill(STRENGTH)`가 값 변화 없는 그대로 채우기가 되어 React `onChange`가 전혀 안 일어남(그래서 `scheduleSave`도, POST도 없음) → 그 뒤 실제 윤도현 페이지로의 네비게이션은 한 박자 늦게 조용히 일어나지만 이미 autosave()의 10초 대기는 못 쓴 채 흘러감
  - `src/components/teacher/FeedbackReviewScreen.tsx`의 `scheduleSave`/`timer` ref·클로저 자체는 정상(BUG-010 투자 메모의 가설은 틀렸다 — `key={selected.student.id}`로 학생마다 깨끗하게 새로 마운트되고, 저장도 매번 해당 학생 id로 정확히 감)
- 원인: 제품 코드가 아니라 테스트의 `page.waitForURL(/[?&]student=/)`가 "어떤 student든 상관없이 이미 그 패턴이면 통과"라서, 느린 네비게이션 중간에 이전 학생 페이지에 대고 다음 줄을 실행하는 것
- 수정: `tests/qa/S03-edge-week.spec.ts`의 [4/7] 루프에서 클릭하기 전에 링크의 `href`로 그 학생의 id를 미리 읽어, `waitForURL`이 "그 학생 id로 바뀔 때까지"를 구체적으로 기다리게 함. 학생 6명 전체를 도는 루프라 저장+리프레시 요청이 40개 안팎이라 기본 30초 테스트 타임아웃도 빠듯해 60초로 늘림(둘 다 테스트 코드만 수정, 제품 코드는 안 건드림)
- 재발 방지 테스트: tests/qa/S03-edge-week.spec.ts [4/7] 전체(학생 6명 모두 강점/보완점/코멘트를 쓰고 통과, `test.fixme` 해제, qa:try로 42.9초에 통과 확인)

## BUG-013 높음 열림 | QA-S05

- 증상: pnpm qa:dev 로그(test-results/qa-dev.log)에 saveRecordAction의 memo, saveFeedbackAction의 comment/improve/strength 인자가 그대로 찍힘(279건). Next.js 개발 서버 기본 기능 logging.serverFunctions가 느린 Server Action을 함수명+인자+시간으로 터미널에 출력하고, 그 출력을 파일로 리다이렉트해 발생. AGENTS.md 절대 규칙 10(로그에 메모 원문을 남기지 않는다) 위반. pii-auditor 하위 에이전트로 확인(코드가 직접 로그를 찍는 곳은 없음, perf-summary는 숫자만)
- 재현: `pnpm qa:dev`로 맥 개발 서버를 띄우고 `/t/record/<weekId>`에서 학생 메모 칸을 채우면(자동저장) `test-results/qa-dev.log`에 `└─ ƒ saveRecordAction("<weekId>", "<studentId>", {"memo":"<입력한 메모 원문>"}) in NNNms ...` 줄이 그대로 남는다. `/t/review`의 강점/보완점/코멘트도 같은 방식으로 `saveFeedbackAction`에 찍힌다
- 원인: Next.js 개발 서버는 `logging.serverFunctions`가 기본값(켜짐)이라 느린 서버 액션을 함수명+인자+소요시간으로 터미널에 출력한다. `qa:dev`가 그 터미널 출력을 `qa-dev.log` 파일로 리다이렉트하면서 학생 메모/피드백 원문이 디스크에 평문으로 남았다 (애플리케이션 코드가 직접 로그를 찍는 경로는 없음, `perf-summary`는 숫자만 담음 — pii-auditor로 확인)
- 수정: `next.config.ts`에 `logging: { serverFunctions: false }` 추가. 기존에 메모 원문이 남아 있던 `test-results/qa-dev.log`(gitignore 대상, 저장소 유출은 아님)는 삭제
- 재발 방지 테스트: 서버 로그 출력은 Next.js 개발 서버 내부 동작이라 단위 테스트로 재현이 어렵다. 대신 QA-S05 로그 검사(하위 에이전트, pii-auditor)가 `qa-dev.log`를 매 점검마다 다시 grep해 메모/피드백 문구가 없는지 확인하는 것으로 재발 방지
