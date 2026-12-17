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
