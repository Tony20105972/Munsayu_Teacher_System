# Phase 5.5: 전 과정 점검과 즉시 수정 (2~3일)

## 목표
- Phase 1~5가 만든 모든 화면과 흐름을 **배포된 미리보기에서** 하나씩 실행해 본다. 실패하면 그 자리에서 재현 테스트를 쓰고 고치고 기록한 뒤 다음 항목으로 간다
- 끝나면 "명단 올리기 → 수업 기록 → 피드백 승인 → 엑셀 → 학부모 리포트"가 운영과 같은 환경에서 막힘 없이 돈다는 증거(점검 목록, 버그 기록, e2e)가 남는다

## 왜 지금
- Phase 5는 작업 10·11(e2e, 점검 에이전트, 수동 확인)을 생략하고 병합했다 (`docs/reports/phase-5.md` 7절)
- 그 뒤 운영에서 나온 문제는 모두 **로컬 검증은 통과하고 배포에서만 깨진** 종류였다: 엑셀 양식 파일이 배포 묶음에 없음, 함수 지역이 미국 동부, 링크 주소가 임시값, 미리보기 환경 변수 없음, 실제 명단 모양에서 번호를 못 읽음, 화면과 문자 미리보기의 주차 이름이 다름
- Phase 6(관리자 화면)은 이 흐름 위에 쌓인다. 바닥을 먼저 확인한다

## 하지 않는 것
- 새 기능, 화면 개편, 버그 원인이 아닌 리팩토링 (떠오르면 `docs/plan/backlog.md`에 한 줄)
- **운영 주소에서 점검하지 않는다.** 점검은 미리보기 주소에서만 한다
- DB는 운영 시작 전이라 운영과 미리보기가 같은 Supabase 프로젝트를 쓴다 (실제 학생 데이터 없음, 2026-12-17 사용자 확인). 점검 데이터는 가짜만 넣고 Phase 끝에 전부 비운다. **점검 지점 밖에 학생이 보이면(실제 데이터가 들어왔다는 신호) 멈추고 묻는다**
- 실제 학생 명단, 실제 휴대폰 번호를 쓰지 않는다 (`fixtures/`와 점검 데이터는 가짜 이름과 `010-0000-00xx`)

## 1. 점검 환경
| 항목 | 정한 것 |
|---|---|
| 점검 대상 | 이 Phase 브랜치(`phase-5.5/qa`)의 Vercel 미리보기 배포. 브랜치 고정 주소를 `QA_BASE_URL`로 쓴다. 고칠 때마다 푸시하면 같은 주소에 새로 배포된다 |
| DB | 운영과 같은 Supabase 프로젝트 (운영 시작 전, 실제 데이터 없음). Vercel Preview는 Supabase 변수 3개를 운영과 같은 값으로 쓰고 `APP_URL`, `REPORT_BASE_URL`만 미리보기 주소로 따로 둔다 |
| 비밀값 | 사람이 저장소 밖 로컬 파일 `.env.qa.local`에 넣는다: `QA_BASE_URL`, `QA_DATABASE_URL`, `QA_SUPABASE_URL`, `QA_SUPABASE_SERVICE_ROLE_KEY`, `QA_PROJECT_REF`, `VERCEL_AUTOMATION_BYPASS_SECRET`. 에이전트는 이 파일을 열지 않는다. 스크립트와 Playwright 설정만 dotenv로 읽는다 |
| 안전장치 | 점검 스크립트는 DB 주소에 `QA_PROJECT_REF`가 없거나, `QA_BASE_URL`이 운영 주소와 같거나, `점검 지점` 밖에 학생이 있으면 시작하지 않는다 |
| 로그인 | 메일함 없이 로그인한다: 서비스 키로 `auth.admin.generateLink`(magiclink)를 만들어 받은 `hashed_token`으로 `/auth/callback?token_hash=…&type=magiclink`에 들어간다 (작업 1에서 콜백이 `token_hash`를 받게 고친다) |
| Vercel 보호 | 미리보기 보호를 우회하는 자동화용 비밀값을 Playwright 요청 머리글(`x-vercel-protection-bypass`, `x-vercel-set-bypass-cookie: true`)에 넣는다 |

## 2. 준비 (작업 1에서 만든다)
1. `src/app/api/version/route.ts`: `{ sha }`만 돌려준다 (`VERCEL_GIT_COMMIT_SHA`, 없으면 `"local"`). 다른 정보는 넣지 않는다
2. `scripts/qa/wait-deploy.mjs`: `QA_BASE_URL/api/version`의 sha가 `git rev-parse HEAD`와 같아질 때까지 기다린다 (15초 간격, 최대 10분). 고친 뒤 재확인 전에 항상 돌린다
3. 콜백 `src/app/auth/callback/route.ts`: `code`(지금)와 함께 `token_hash` + `type`이면 `supabase.auth.verifyOtp`로 세션을 만든다. 단위 테스트. 이것은 메일 링크를 다른 브라우저에서 열 때 실패하던 문제(QA-A02)를 고치는 길이기도 하다. 실제 메일 양식을 바꾸는 것은 사람 일이다 (Supabase 대시보드, 보고서에 적는다)
4. `scripts/qa/seed.ts`: 점검 데이터를 지우고 다시 넣는다 (여러 번 돌려도 같은 결과)
   - 모든 점검 데이터는 지점 `점검 지점` 아래와 `@cosmo.test` 계정에만 만든다 (비울 때 기준)
   - 지점 `점검 지점` 1, 반 2, 학생 15: 형제(같은 보호자 번호) 1쌍, 같은 이름 2명, 보호자 번호 없음 1, 결석 1, 휴원 1
   - 계정 `qa-hq`, `qa-manager`, `qa-teacher`, `qa-teacher2`(다른 반), `qa-empty`(반 없음) `@cosmo.test`. auth 사용자가 없으면 `admin.createUser`(이메일 확인됨)로 만든다
   - 점검 명단 파일 `fixtures/qa/*.xlsx|csv`: QA-D01, D02의 모양별 가짜 파일 (만드는 스크립트를 같이 둔다)
5. `playwright.qa.config.ts`와 `tests/qa/`: baseURL `QA_BASE_URL`, 우회 머리글, 개발 서버 없음, 휴대폰 390과 PC 1366. `tests/qa/helpers/login.ts`가 위 로그인을 한다. `package.json`에 `qa:seed`, `qa:e2e`
6. `.env.example`에 위 변수 이름만 추가 (값은 비움)

## 3. 항목 루프 (작업 2~8에서 반복)
관점 하나가 작업 하나다. 관점 안의 항목은 `node scripts/agent/qa.mjs`가 순서를 정한다.

1. `node scripts/agent/qa.mjs show <관점>` → 열린 버그가 있으면 그것부터, 없으면 '다음' 항목
2. 항목의 '확인' 방법으로 실행한다. 흐름 항목은 `tests/qa/<관점>.spec.ts`에 테스트로 쓰고 미리보기에서 돌린다 (`pnpm qa:e2e -- -g QA-A04`). 한 번 쓰는 수동 확인보다 남는 테스트가 낫다
3. **통과:** `qa.mjs pass QA-A04 "<증거 한 줄>"`. 증거는 테스트 이름, 명령 결과 한 줄, 캡처 경로
4. **실패:** `qa.mjs fail QA-A04 "<증상 한 줄>" <높음|중간|낮음>` → `docs/qa/bugs.md`에 BUG-NNN이 생긴다. 재현과 원인 줄을 채운다
5. **고치기 (같은 세션에서):**
   1. 재현 테스트를 먼저 쓴다. 로직이면 단위, 통합 테스트(PGlite), 흐름이면 `tests/qa/`. 지금 코드에서 실패하는지 본다
   2. 원인만 고친다. `pnpm verify:fast`
   3. 커밋 `fix(<모듈>): <증상> (BUG-NNN)`, 푸시
   4. `qa.mjs fixed BUG-NNN <커밋> "<재발 방지 테스트 파일과 이름>"` (테스트가 없으면 닫히지 않는다)
   5. `node scripts/qa/wait-deploy.mjs` 후 항목을 다시 실행해 `pass`
6. **보류:** 한 세션에 못 고치거나, 멈추고 물어야 하는 결정(학부모 문안 구조, 개인정보 저장, 권한 모델, 스키마의 데이터 삭제, 외부 서비스)이면 `qa.mjs hold QA-A04 "<질문>"`, `docs/runs/phase-5.5/answers.md`에 질문을 적고 다음 항목으로 간다. 한 버그 때문에 점검 전체가 멈추지 않게 한다
7. 관점의 남은 항목이 0이고 실패가 0이면 (`qa.mjs show <관점>`이 '끝') `state.mjs done <작업 번호> <커밋>`

**중간 병합:** 관점을 끝낼 때 그 관점에서 **높음** 버그를 고쳤으면 운영 사용자가 기다리지 않게 PR을 열고 CI 통과 뒤 병합 여부를 한 번 묻는다. 승인되면 `gh pr merge <번호> --merge` (브랜치는 지우지 않는다) 후 같은 브랜치에서 계속한다. 자동 실행에서는 묻지 않고 계속한다.

## 4. 관점별 메모 (점검 목록 `docs/qa/checklist.md`의 머리글과 같은 글자)
| 관점 | 먼저 볼 곳 | 이미 알려진 사고 |
|---|---|---|
| E 배포 환경 | `src/server/export/xlsx.ts`, `next.config.ts`, `vercel.json`(아직 없음, 지역 고정 때 만든다), `src/server/config/` | 엑셀 양식 파일 번들 누락, 함수 지역 IAD1, 링크 임시값, 미리보기 환경 변수 없음. 실행 중 파일을 읽는 곳을 `readFile`, `readFileSync`, `process.cwd()`로 전수 검색해 `outputFileTracingIncludes`에 넣는다 |
| A 전체 흐름 | `tests/e2e/`의 기존 사양 | 로컬 e2e는 통과했지만 미리보기에서는 돌린 적 없음. 같은 흐름을 `tests/qa/`로 옮겨 미리보기에서 돈다 |
| B 권한 | `scopeFor`, `assertClass`, `assertCanWriteClass` | 백로그에 `/t/review` 서버 액션 가드 테스트 부재가 있다 (QA-B04가 닫는다) |
| D 데이터 경계 | `src/lib/phone.ts`, `src/lib/date.ts`, `src/server/roster/import/`, `src/server/export/rows.ts` | 번호 열 미검출(숫자 칸, 공백 구분), 수강 시작일, 주차 이름 불일치, 첨삭본 학생 미지정 |
| F 개인정보 | Vercel 런타임 로그, `src/app/r/[token]/` head | Phase 5 pii 점검을 생략함 |
| C 화면 | `pnpm screens`, 시안 | 다크 모드 가독성(고침), `/t/review` 반 없음 404(고침): 재발 확인 |
| G 속도 | `docs/perf/baseline.md`, 런타임 로그의 처리 시간 | 지역 변경 뒤 기준값을 다시 잰다. 1초 넘는 화면만 고친다 |

## 5. 토큰 아끼기 (이 Phase에서 특히)
- 캡처 이미지는 C 관점과 실패 증거에만 연다. 다른 관점은 화면 텍스트와 값으로 확인한다
- 런타임 로그는 필터해서 필요한 몇 줄만 본다. 전체 로그, 전체 HTML을 읽지 않는다
- 점검 에이전트(scope, pii, copy, spec)는 하위 에이전트로 돌리고 결론만 받는다
- 관점 하나가 여러 세션에 걸쳐도 된다. 진척은 항목 단위로 세션 기록에 남는다 (`qa.mjs`가 `state.mjs progress`를 부른다)

## 작업 순서
| # | 작업 | 확인 |
|---|---|---|
| 1 | 준비: 버전 라우트, 배포 대기, token_hash 콜백, 점검 데이터, Playwright qa 설정 (2절) | 미리보기에서 점검 계정 5개가 로그인되는 `tests/qa/setup.spec.ts` |
| 2 | 관점 E 배포 환경 | `qa.mjs show E` 끝 |
| 3 | 관점 A 전체 흐름 | `qa.mjs show A` 끝 |
| 4 | 관점 B 권한 | `qa.mjs show B` 끝 |
| 5 | 관점 D 데이터 경계 | `qa.mjs show D` 끝 |
| 6 | 관점 F 개인정보 | `qa.mjs show F` 끝 |
| 7 | 관점 C 화면 | `qa.mjs show C` 끝 |
| 8 | 관점 G 속도 | `qa.mjs show G` 끝 |
| 9 | 마무리: 사람 확인(H) 목록을 사용자에게 보내고 결과 기록, 점검 에이전트 4개, 회귀 e2e를 CI용 로컬 사양에도 반영, DB 비우기(아래) | `/phase-close` |

## DB 비우기 (작업 9, 사용자 확인 한 번)
- `scripts/qa/reset.ts`: 먼저 지울 개수(테이블별 행, 저장소 파일, 로그인 계정)만 보여 주고(`--dry-run`이 기본), 사용자가 확인하면 지운다
- 지우는 것: `app` 스키마의 모든 업무 데이터, 저장소 버킷의 모든 파일, `@cosmo.test` 로그인 계정. **남기는 것: 본사 계정(사람이 `admin:create`로 만든 것)과 마이그레이션 기록**
- 지운 뒤 `점검 지점` 밖 학생 0, 공유 링크 0을 확인해 보고서에 적는다
- 실제 운영을 시작할 때는 운영용 Supabase 프로젝트를 서울에 새로 만든다 (`docs/plan/backlog.md`)

## 완료 기준
- `docs/qa/checklist.md`의 E, A, B, D, F, C, G에 남은 항목과 실패가 0 (보류는 `answers.md`에 사용자 답이 있는 것만)
- 높음 등급 열린 버그 0, 고친 버그마다 재발 방지 테스트가 있음 (`docs/qa/bugs.md`)
- 미리보기에서 `pnpm qa:e2e` 전체 통과, 로컬 `pnpm verify` 통과
- H 항목은 사용자 결과가 기록됐거나 보고서에 '미확인'으로 적힘
- DB를 비웠고 그 결과(남은 행 수)가 보고서에 있음
- 보고서 `docs/reports/phase-5.5.md`에 관점별 통과 수, 버그 수(등급별), 보류와 질문, 사람이 할 일(메일 양식 등)

## 정할 것
| 항목 | 기본값 | 표시 |
|---|---|---|
| 미리보기 준비 (`.env.qa.local`, Vercel Preview 환경 변수 5개, 자동화 우회 비밀값, Supabase Redirect URL에 미리보기 주소) | 사람이 넣는다. 에이전트는 이름과 넣는 곳만 안내한다 | **멈춤** (없으면 작업 1을 시작하지 못함) |
| 점검 DB | 운영과 같은 프로젝트 (운영 시작 전, 실제 데이터 없음). 가짜만 넣고 끝에 비움 | 확정 (2026-12-17) |
| 점검 계정 메일 | `qa-*@cosmo.test` (받지 않는 주소, 관리자 링크 생성으로 로그인) | 기본값 |
| 높음 버그 중간 병합 | 관점이 끝날 때 한 번 묻는다 | 기본값 |
| 사람 확인(H) | 사용자가 결과를 알려 주면 기록, 없으면 보고서에 미확인 | 기본값 |
