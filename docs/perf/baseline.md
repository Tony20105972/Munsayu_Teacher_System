# 성능 기준선

## 측정 환경

- 운영 DB에 직접 쓰기 측정을 하는 대신, **로컬 Supabase(도커) + `pnpm build && pnpm start`(프로덕션 빌드)** 로 측정했다
  (사용자 결정, 2026-12-17). 가짜 지점("성능측정 테스트 지점") 아래 반 1개, 학생 18명, 이번 주 수업
  기록/피드백 초안을 만들어 실제 반 크기(학생 수)에 가깝게 맞췄다 (`scripts/_perf-setup-tmp.ts`, 커밋 안 함)
- **이 측정으로 확인할 수 있는 것:** 쿼리 횟수(N+1), 직렬 대기 여부, 중복 호출 여부, 화면별 전체 쿼리 수
- **이 측정으로 확인할 수 없는 것:** 함수-DB 지역 간 네트워크 왕복 시간 (로컬은 지연이 거의 0이다).
  아래 "원인 2) 함수/DB 지역"은 운영 Vercel/Supabase 대시보드에서 별도 확인이 필요하다
- 계측: `src/server/perf/timing.ts` (요청마다 `reqId`로 묶어 인증/쿼리 단계별 ms, 횟수를 console.log).
  개인정보는 담지 않는다
- 표의 숫자는 로컬 환경의 절대값이라 운영 환경 실제 체감 시간과는 다르다. **쿼리 횟수와 상대적 비중**이
  운영에서 느려지는 원인을 가리키는 신호다

## 화면/액션별 (5회 측정)

| 대상                                    | 쿼리 수(요청당) | 첫 요청 | 이후 평균 | 최소–최대 |
| --------------------------------------- | --------------: | ------: | --------: | --------: |
| `/t/record` (반→주차 이동, 이중 이동 1) |               5 |    16ms |      16ms |   12–19ms |
| `/t/record/[weekId]` (이중 이동 2)      |              10 |    15ms |      17ms |   14–20ms |
| `/t/review` (반→주차 이동, 이중 이동 1) |               5 |    17ms |      16ms |   14–18ms |
| `/t/review/[weekId]` (이중 이동 2)      |              25 |    62ms |      62ms |   50–87ms |
| `/t/students`                           |              10 |    77ms |      49ms |   44–77ms |
| `/admin/students`                       |               3 |    12ms |      15ms |   12–22ms |
| `/admin/staff`                          |               3 |    12ms |      11ms |    9–12ms |
| 수업 기록 저장 (`saveRecordAction`)     |               5 |    25ms |      13ms |   10–25ms |
| 피드백 승인 (`approveAction`)           |               5 |    16ms |      17ms |   13–20ms |

추가로, 모든 `/t/*` 화면은 공유 레이아웃(`t/layout.tsx`)이 매번 같이 실행되며 **쿼리 16~17개, 34~63ms**가
더 든다 (아래 레이아웃 행). `/t/record`, `/t/review` 이중 이동은 레이아웃이 **두 번**(바로가기 요청 +
최종 페이지 요청) 실행된다.

| 대상                    | 쿼리 수 |               평균 |
| ----------------------- | ------: | -----------------: |
| `layout:teacher` (공유) |      16 |            34–63ms |
| `proxy:auth` (미들웨어) |       — | 평균 4.8ms (n=629) |

## 원인 확인 (측정+코드로 확인된 것만)

1. **`/t/review`의 `getFeedbackBoard` N+1 루프 — 가장 큰 단일 원인.**
   `src/server/feedback/board.ts`의 `for (const record of recordRows) { await getFeedbackDraftByRecordId(...) }`가
   학생 수만큼(18명) 순차 쿼리를 한다. 이 함수가 **(a)** 모든 `/t/*` 레이아웃의 알림 배지 계산,
   **(b)** `/t/review/[weekId]` 페이지에서 선택 전/후 **두 번** 호출된다. 측정에서
   `feedbackDraftLoop`는 매번 13~20ms(학생 18명 기준)였고, 이게 레이아웃 1회 + 페이지 2회 = **요청마다
   최대 3번** 반복된다. 운영처럼 쿼리 왕복이 20~50ms라면 학생 18명 × 3번 = 쿼리 54개, 1초 이상 걸릴 수 있다
2. **함수 지역(icn1) ↔ Supabase 지역(도쿄) 불일치 — 코드로 못 고친다.** 로컬 측정은 지연이 0이라 직접
   확인 못 했지만, 쿼리 수가 레이아웃 16개 + 페이지 10~25개로 많아서 왕복마다 지역 차이만큼
   누적된다. **Vercel 프로젝트 설정(함수 지역)을 Supabase 프로젝트 지역과 맞추는 건 대시보드에서
   해야 한다** — PR 본문에 적는다
3. **미들웨어와 레이아웃이 인증을 각각 확인한다 (중복 확인).** `proxy.ts`(미들웨어)가
   `supabase.auth.getUser()`를 한 번, 그리고 React 트리 안에서 `getCurrentStaff()`(React `cache()`로
   레이아웃·페이지 사이에는 중복 제거됨)가 또 한 번 — **요청마다 Supabase Auth API를 2번** 부른다.
   레이아웃과 페이지 "사이"의 중복은 이미 `cache()`가 막고 있어서(확인됨), 고칠 대상은 **미들웨어 쪽**이다
4. **`getWeekBoard`가 독립 쿼리 7개를 순서대로 기다린다.** `enrolledStudents`, `assessments`,
   `dueAssignments`는 서로 의존하지 않는데 순차 실행된다 (`src/server/lessons/queries.ts`).
   `Promise.all`로 묶을 수 있다
5. **`/t/students`의 학생별 지표 5종이 각각 학생 수만큼 쿼리한다.** `guardiansByStudent`,
   `vocabByStudent`, `homeworkRateByStudent`, `portfolioByStudent`, `sentReportsByStudent` 모두
   `Promise.all(studentRows.map(...))` 형태라 직렬은 아니지만, 쿼리 왕복이 비싼 환경에서는 묶어서
   `inArray` 쿼리로 바꾸는 게 유리하다 (측정: 학생 18명 기준 쿼리 10개 그룹, 44~77ms)
6. **`/t/record`, `/t/review`의 "반→오늘 주차로 이동" 이중 이동.** 메뉴가 바로 `/t/record`,
   `/t/review`(주차 없는 주소)로 연결돼 있어 서버가 주차를 찾아 302로 다시 이동시킨다. 레이아웃
   포함 인증·쿼리 전체가 **두 번** 돈다 (위 표에서 "이중 이동 1/2" 두 줄이 한 번의 사용자 클릭에 해당)
7. **`revalidatePath`/`revalidateTag`는 쓰이지 않는다 (해당 없음).** 저장소 전체에서 호출이 없고,
   클라이언트가 `router.refresh()`로 갱신한다. 이 항목은 원인이 아니다 — 코드 변경 없음
8. **`loading.tsx`가 저장소 어디에도 없다.** 이동 중 아무 표시가 없어 멈춘 것처럼 보인다 (확인:
   `find src/app -iname loading.tsx` 결과 0개). 쿼리 시간 자체는 줄지 않지만 체감 반응성은 개선된다
9. **DB 연결 설정은 `{ prepare: false }`만 있고 그 외 기본값.** 로컬 측정으로는 문제를 못 찾았다.
   운영에서 Supabase 커넥션 풀러(포트 6543, pgbouncer) 대신 direct(5432)를 쓰고 있는지는 환경변수라서
   코드로 확인 불가 — PR 본문에 확인 요청

## 다음 (작업 4)

효과가 큰 순서로: **(1) `getFeedbackDraftByRecordId` N+1을 `inArray` 배치 쿼리로**, **(2) `/t/review/[weekId]`가
`getFeedbackBoard`를 두 번 부르는 것을 한 번으로**, **(3) 미들웨어 인증 확인 경량화**, **(4) `getWeekBoard`
독립 쿼리 `Promise.all`화**, **(5) `loading.tsx` 추가**. 고칠 때마다 다시 재서 아래에 전후 표를 추가한다.

## 고친 뒤 재측정 (작업 4, (1)(2)(4)(5))

같은 환경(로컬 Supabase + 프로덕션 빌드, 같은 가짜 반·학생 18명, 같은 주차)에서 다시 쟀다. 측정은
`pnpm build && pnpm start` 후 Playwright로 강사/지점장 계정에 로그인해 같은 화면을 5회씩 열고, 서버
stdout의 `perf-summary` 로그를 집계했다(스크립트는 이번에도 임시 파일, 커밋 안 함). **고치지 않은
항목(미들웨어 인증, `/t/students`, `/t/record`)은 비교 대상으로 같이 쟀다 — 변화가 없어야 정상이고,
실제로 변화가 없었다.**

| 대상                                     | 쿼리 수(전→후) |   이후 평균(전→후) | 최소–최대(후) |
| ---------------------------------------- | -------------: | -----------------: | ------------: |
| `/t/review/[weekId]` (이중 이동 2)       |        25 → 15 |        62ms → 29ms |       25–34ms |
| `/t/review` (반→주차 이동, 이중 이동 1)  |          5 → 5 |        16ms → 14ms |       12–16ms |
| `/t/record/[weekId]` (이중 이동 2)       |        10 → 10 |        17ms → 17ms |       12–23ms |
| `/t/record` (반→주차 이동, 이중 이동 1)  |          5 → 5 |        16ms → 15ms |       13–29ms |
| `/t/students` (고치지 않음, 비교용)      |        10 → 10 |        49ms → 53ms |       45–58ms |
| `/admin/students` (고치지 않음, 비교용)  |          3 → 3 |         15ms → 9ms |        8–13ms |
| `/admin/staff` (고치지 않음, 비교용)     |          3 → 3 |         11ms → 8ms |        5–10ms |
| `layout:teacher` (공유, badge 계산 포함) |        16 → 15 |  34–63ms → 17–43ms |       17–43ms |
| `proxy:auth` (미들웨어, 고치지 않음)     |              — | 4.8ms → 4ms(n=900) |        2–15ms |

- **가장 큰 효과는 예상대로 `/t/review/[weekId]`.** N+1 배치화(원인 1) + `getFeedbackBoard` 중복 호출
  제거(원인 6의 전제)를 합쳐 쿼리 25→15, 평균 62ms→29ms로 **절반 이하**. 레이아웃의 배지 계산도 같은
  배치 함수를 타므로 16→15로 줄었다(차이가 1뿐인 건 `feedbackDraftLoop`가 반복 횟수와 무관하게
  `time()` 호출 자체는 1번으로 쌓였기 때문 — 묶인 쿼리 1개가 실제로는 학생 수만큼의 왕복이었던 것이
  이제 진짜 쿼리 1개가 됨. 운영 환경(쿼리 왕복이 비싼 곳)에서는 이 표의 로컬 ms 차이보다 훨씬 크게
  체감될 것으로 예상)
- **`getWeekBoard` `Promise.all`화(원인 4)는 로컬 측정으로는 눈에 띄는 차이가 없었다.** 로컬은 쿼리
  왕복이 거의 0이라 직렬/병렬 차이가 드러나지 않는다 — 측정 못 하는 것으로 이미 적어 둔 한계(위
  "측정 환경" 절)와 같다. 운영(쿼리 왕복 20~50ms)에서 독립 쿼리 3+3개를 병렬로 보내면 그만큼 줄 것으로
  기대하지만, 이 문서에 실측값으로 남기지는 못한다
- **고치지 않은 항목(미들웨어, `/t/students`, `/t/record` 자체)은 측정값도 그대로(오차 범위 안).**
  비교군이 흔들리지 않았다는 것은 위 개선이 실제 코드 변화 때문이라는 신호
- `loading.tsx`(원인 8, `/t/record`, `/t/review`, `/t/students`, `/admin/students`, `/admin/staff`에
  추가)는 쿼리 시간에 안 잡힌다 — 체감 반응성 문제라 이 표로는 확인 못 한다

## (3) 미들웨어 인증 중복 확인 — 사용자 결정(2026-12-17)으로 진행

Supabase의 미들웨어+서버 컴포넌트 이중 확인은 흔히 "각 계층이 독립적으로 검증한다"는 defense-in-depth
목적으로 쓰인다(미들웨어 매처 설정 실수 등으로 우회될 가능성에 대비). 이 트레이드오프를 사용자에게
알리고, 그래도 진행하라는 결정을 받은 뒤 다음과 같이 고쳤다.

- `proxy.ts`: 요청 맨 앞에서 클라이언트가 보냈을 수도 있는 `x-verified-staff-email` 헤더를 **항상
  먼저 지운다**(`requestHeaders.delete(...)`). `isProtected`(= `/t`, `/admin`) 경로에서
  `supabase.auth.getUser()`로 검증에 성공했을 때만 그 이메일을 다시 채워 넣는다. 헤더를 반영하려면
  `request`를 다시 만들어야 하는데, 그 시점에 쿠키 갱신(`setAll`)이 이미 만들어 둔 `response`(세션
  갱신 쿠키 + Supabase가 요구하는 캐시 금지 헤더)를 버리지 않고 새 `response`로 그대로 옮겨 담는다
  (`refreshedCookies`, `noCacheHeaders`로 보관)
- `src/server/auth/session.ts`의 `getCurrentStaff`(→`getVerifiedEmail`): 헤더가 있으면 그 이메일을
  그대로 쓰고 Supabase Auth API를 다시 부르지 않는다. 헤더가 없으면("/"처럼 미들웨어가 확인하지 않은
  경로, 또는 보호 경로인데 지워진 채로 온 경우) 기존처럼 직접 `supabase.auth.getUser()`로 확인한다 —
  이 경로의 동작은 그대로다
- 단위 테스트: `session.test.ts` 3개(헤더 있음 → API 재호출 안 함, 헤더가 빈 문자열 → null·API 호출
  안 함, 헤더 없음 → API로 직접 확인), `src/proxy.test.ts` 3개(보호 경로에서 위조 헤더를 실제 인증
  결과로 덮어씀, 보호되지 않은 경로에서 위조 헤더를 지우고 넘기지 않음, 인증 실패 시 로그인 리다이렉트)
- Next.js `NextResponse.next({ request })`가 `request.headers`를 **호출 시점에** 읽어 굳힌다는 것을
  `node_modules/next/dist/server/web/spec-extension/response.js`의 `handleMiddlewareField`로 먼저
  확인하고(호출 뒤에 헤더를 바꿔도 반영 안 됨), 작은 스크립트로 직접 재현해 본 뒤 헤더 설정 순서를
  정했다

**점검 에이전트(scope-auditor)가 구현 중 실제로 잡은 높음 등급 문제 1건:** 처음 구현은
`isProtected`일 때만 헤더를 `set`하고 그 외 경로는 건드리지 않았다. `src/app/page.tsx`("/")처럼
보호 경로 밖에서도 `getCurrentStaff()`를 쓰는 곳이 있어, 로그인하지 않은 채로 `GET /`에
`x-verified-staff-email: <아는 직원 이메일>`을 직접 붙이면 Supabase 세션 확인 없이 그 직원으로
인식되어(`/t` 또는 `/admin`으로 리다이렉트하는 응답만으로 "이 이메일이 활성 직원인지, 어떤 역할인지"
노출되는 계정·역할 오라클) 신뢰 경계가 "미들웨어를 거쳤는지"가 아니라 "헤더가 있는지"에만 걸려 있는
구조였다. 위 "항상 먼저 지운다" 방식으로 고쳐, 헤더는 미들웨어가 실제로 검증했을 때만 존재할 수
있게 했다. `curl -H "x-verified-staff-email: ..."`로 `/`와 `/t`에 직접 위조 헤더를 보내 둘 다
`/login`으로만 리다이렉트됨을 로컬 서버로 재확인했고, `src/proxy.test.ts`로 회귀 테스트를 남겼다

**재측정 결과(같은 환경, 같은 5회 반복):** 측정한 모든 `layout:teacher`/`layout:admin` 요청(47건)에서
`auth:getUser` 단계가 완전히 사라졌다(`hasAuthGetUser: false`). `/` 같은 보호되지 않은 경로는 그대로
직접 확인하는 것을 수동으로 확인(비로그인 상태로 `/` 요청 → `/login`으로 정상 리다이렉트).
`pnpm verify`의 e2e(로그인 플로우 포함) 12개가 모두 통과해 실제 쿠키 갱신 흐름이 깨지지 않았음을
확인했다. 로컬 환경 특성상 이 항목 자체의 ms 차이(평균 4~5ms)는 표에 넣기엔 오차 범위 안이라 생략하고,
"요청마다 Supabase Auth API를 2번 → 1번 부른다"는 구조적 변화로만 기록한다
