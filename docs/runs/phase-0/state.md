---
phase: 0
status: running
branch: phase-0/foundation
doc: docs/plan/phases/phase-0-foundation.md
session: 1
started: 2026-12-14 00:52
updated: 2026-12-14 00:59
---
# Phase 0 실행 상태

## 작업
- [x] 1. 임시 폴더에 create-next-app → 필요한 파일만 옮김(1절 표), 의존성, tsconfig, Next 에이전트 블록을 AGENTS.md에 | 확인: `pnpm typecheck`
- [ ] 2. scripts, vitest(2 projects), playwright, prettier, ESLint 범위(3-1절) | 확인: `pnpm lint`, `pnpm test`, `pnpm test:guards` 실행됨
- [ ] 3. env.ts, db client, drizzle.config, `app` 스키마 | 확인: `pnpm typecheck`
- [ ] 4. test-db(PGlite), db-rollback 스크립트 | 확인: `test-db.test.ts`
- [ ] 5. lib: josa, bytes, date + 테스트 | 확인: `pnpm test`
- [ ] 6. layout, 폰트(`@fontsource`), tokens, 홈, smoke e2e | 확인: `pnpm build`, `pnpm test:e2e`, `pnpm screens -- --routes /` (브라우저 없는 작업 공간이면 CI의 '빌드, e2e')
- [ ] 7. CI 초록색 | 확인: GitHub Actions

## 지금 하던 일
- 작업 1(스캐폴드, 의존성 설치) 완료. 다음은 작업 2: scripts(seed.ts, db-rollback.mjs 아직 안 만듦), vitest 2 projects(unit/guards) 설정, playwright.config.ts, prettier, eslint 3-1절 Node 글로벌 블록. 주의: pnpm-workspace.yaml에 esbuild:true 추가함(drizzle-kit/vitest 빌드 스크립트 허용). next.config.ts는 빈 설정. layout.tsx는 임시(Geist 폰트 제거, LayoutProps 미사용) - 작업 6에서 fontsource로 교체 예정.

## 막힌 것
- 없음

## 세션 기록
| 세션 | 시작 | 끝 | 끝난 이유 | 완료한 작업 |
|---|---|---|---|---|
| 1 | 2026-12-14 00:52 | 2026-12-14 00:59 | 한도 | 1 |
