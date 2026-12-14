# Phase 0 사실 모음 (자동 생성, 2026-12-14)

- 설계: docs/plan/phases/phase-0-foundation.md
- 브랜치: phase-0/foundation | 기준: origin/main | 시작: 2026-12-14 00:52
- 커밋 16개, 바뀐 파일 36개

## 커밋
- 986630f chore(phase-0): 체크포인트
- ef5128d feat(foundation): 레이아웃 폰트, 토큰, 홈 화면, smoke e2e
- 6a6be82 feat(foundation): josa, bytes, date 유틸과 테스트
- b9f126a chore(phase-0): 체크포인트
- 6fac41f chore(phase-0): 작업 4 완료 표시
- 9952f78 feat(foundation): PGlite 테스트 DB, db-rollback 스크립트
- 9cd4cbe chore(phase-0): 체크포인트
- ab3cb37 chore(phase-0): 작업 3 완료 표시
- 8e823c8 feat(foundation): env 검증, drizzle 설정, app 스키마, db 클라이언트
- 622a623 chore(phase-0): 작업 2 완료 표시
- 053ba32 fix(foundation): vitest passWithNoTests를 프로젝트 레벨에서 최상위로 이동
- a8f974a wip(foundation): vitest, playwright, eslint, seed 스텁 (task 2 진행 중)
- 046b18d chore(phase-0): 체크포인트
- 8a4248c chore(phase-0): 작업 1 완료 표시
- 2d7704d feat(foundation): Next.js 스캐폴드와 의존성 설치
- 9b25794 chore(phase-0): 실행 시작

## 바뀐 파일 (폴더별)
| 폴더 | 파일 수 |
|---|---|
| .claude/settings.json | 1 |
| .gitignore | 1 |
| .nvmrc | 1 |
| AGENTS.md | 1 |
| docs/runs | 2 |
| drizzle.config.ts | 1 |
| eslint.config.mjs | 1 |
| next-env.d.ts | 1 |
| next.config.ts | 1 |
| package.json | 1 |
| playwright.config.ts | 1 |
| pnpm-lock.yaml | 1 |
| pnpm-workspace.yaml | 1 |
| scripts/db-rollback.mjs | 1 |
| scripts/seed.ts | 1 |
| src/app | 4 |
| src/lib | 6 |
| src/server | 5 |
| tests/e2e | 1 |
| tests/guards | 2 |
| tsconfig.json | 1 |
| vitest.config.ts | 1 |

## 마이그레이션
- 없음

## 마지막 verify
- typecheck: pass
- lint: pass
- test: pass (17 passed)
- test:guards: pass (13 passed | 2 skipped)
- check:copy: pass
- build: pass
- test:e2e: pass (2 passed)

## 완료 기준 (설계 문서에서, 결과는 에이전트가 채움)
- `pnpm verify` 통과 (로컬), CI 통과. 브라우저를 받을 수 없는 작업 공간에서는 `pnpm verify:fast` + `pnpm build` 로컬 통과와 CI '빌드, e2e' 통과로 대신한다
- `git status`가 깨끗함 (`next dev`를 한 번 띄운 뒤에도 AGENTS.md가 바뀌지 않음)
- `pnpm screens -- --routes /`가 캡처를 만들고 가로 스크롤 경고 없음

## 세션 기록
| 세션 | 시작 | 끝 | 끝난 이유 | 완료한 작업 |
|---|---|---|---|---|
| 1 | 2026-12-14 00:52 | 2026-12-14 00:59 | 한도 | 1 |
| 2 | 2026-12-14 01:07 | 2026-12-14 01:08 | 한도 |  |
| 3 | 2026-12-14 01:10 | 2026-12-14 01:16 | 한도 | 2, 3 |
| 4 | 2026-12-14 01:16 | 2026-12-14 01:19 | 한도 | 4 |
| 5 | 2026-12-14 01:20 | 2026-12-14 01:37 | 작업 완료 | 5, 6, 7 |
| 6 | 2026-12-14 01:42 |  |  |  |

## 멈춤 항목 답
# Phase 0 멈춤 항목 답

- Supabase 프로젝트: Phase 0에서는 만들지 않는다. Phase 1 시작 전에 사용자가 개발용, 운영용을 만든다 (2026-12-12 사용자 답). Phase 0은 PGlite와 로컬 `supabase init`만 쓴다
