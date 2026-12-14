# Phase 0 보고서: 저장소 기반

- 기간: 2026-12-14 ~ 2026-12-14 | 세션 6회 | 커밋 16개 | PR <아래에 추가>
- 한 줄 요약: 빈 Next.js 앱 위에 검증 장치(typecheck, lint, test, 가드, 문안 검사, build, e2e)가 모두 도는 저장소 기반을 만들었다.

## 1. 완료 기준

| 기준                                                                   | 결과 | 증거                                                                                                                                                                        |
| ---------------------------------------------------------------------- | ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm verify` 통과(로컬), CI 통과                                      | 통과 | 로컬 `pnpm verify`: typecheck/lint/test(17)/test:guards(13 통과, 2 건너뜀)/check:copy/build/test:e2e(2) 모두 pass. CI run 49192713406 전체 초록                             |
| `git status`가 깨끗함 (`next dev` 띄운 뒤에도 AGENTS.md가 바뀌지 않음) | 통과 | AGENTS.md diff 없음. `next-env.d.ts`는 Next.js가 dev/build 때마다 다시 쓰는 생성 파일이라 매 실행 내용이 바뀌지만 이 보고서 커밋에 현재 상태를 포함해 커밋 시점 기준 깨끗함 |
| `pnpm screens -- --routes /`가 캡처를 만들고 가로 스크롤 경고 없음     | 통과 | `artifacts/screens/home_mobile.png`, `home_desktop.png` 생성, 콘솔에 가로 스크롤 경고 없음                                                                                  |

## 2. 만든 것

| 종류            | 이름                                                                                                                                                                                                         |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 테이블          | 없음 (Phase 0은 `app` 스키마만 선언, 테이블은 Phase 2부터)                                                                                                                                                   |
| 서버 함수       | `src/server/env.ts`(Zod 환경 변수 검증), `src/server/db/client.ts`, `src/server/db/test-db.ts`(PGlite), `scripts/db-rollback.mjs`                                                                            |
| 화면            | `/` (COSMO 제목 + 로그인 링크 자리만, 빈 셸)                                                                                                                                                                 |
| 설정, 환경 변수 | `drizzle.config.ts`, `vitest.config.ts`(unit/guards 2 project), `playwright.config.ts`(mobile 390×844, desktop 1366×900), `eslint.config.mjs` 하네스 스크립트 범위, `.nvmrc`(22), `@fontsource/noto-sans-kr` |
| lib             | `src/lib/josa.ts`(hasBatchim, withJosa, callName), `src/lib/bytes.ts`(lmsBytes), `src/lib/date.ts`(formatKoreanDate, todayInSeoul)                                                                           |

## 3. 검증

| 항목          | 결과                                                                                                                                                                    |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 단위 테스트   | 17 / 17 통과                                                                                                                                                            |
| 가드 테스트   | 13 통과, 2 건너뜀 (대상 파일이 아직 없음)                                                                                                                               |
| e2e           | 2 / 2 통과 (mobile, desktop)                                                                                                                                            |
| 문안 검사     | 통과                                                                                                                                                                    |
| CI            | 초록 (run 49192713406, https://github.com/Tony20105972/Munsayu_Teacher_System/actions/runs/49192713406)                                                                 |
| 점검 에이전트 | 해당 없음 — Phase 0은 DB 조회, AI 입력, 학부모 문장, 시안 대조 화면이 아직 없어 scope/pii/copy/spec 네 에이전트 모두 점검 대상이 없음 (각 영역은 Phase 2 이후부터 적용) |

## 4. 화면

| 화면 | 캡처                                                    | 시안과 다른 점                                              |
| ---- | ------------------------------------------------------- | ----------------------------------------------------------- |
| `/`  | `artifacts/screens/home_mobile.png`, `home_desktop.png` | 시안 없음 (Phase 0은 빈 셸 페이지만, 화면 디자인은 범위 밖) |

## 5. 설계와 달라진 점

| 설계 | 실제 | 이유                                                          |
| ---- | ---- | ------------------------------------------------------------- |
| 없음 | —    | 설계 문서(`phase-0-foundation.md`)대로 진행, 벗어난 부분 없음 |

## 6. 임시 결정과 사용자 답

- 임시 결정: 없음 (작업 순서표 그대로 따름)
- 멈춤 항목 답: Supabase 프로젝트는 Phase 0에서 만들지 않는다. Phase 1 시작 전에 사용자가 개발용/운영용 프로젝트를 만든다 (2026-12-12 답). Phase 0은 PGlite와 로컬 `supabase init`만 사용

## 7. 남은 문제

- `next-env.d.ts`는 마지막 실행이 `next dev`인지 `next build`인지에 따라 import 경로가 바뀌는 생성 파일이라 매번 작업 트리에 변경이 나타난다. 기능에 영향 없음
- Supabase 로컬 설정(`supabase init`)은 Phase 1 첫 작업으로 남아 있음

## 8. 다음 Phase 준비물

- Supabase 개발용/운영용 프로젝트 생성 (계정, 지역, 요금제는 사용자가 직접) — Phase 1 시작 전 필요
