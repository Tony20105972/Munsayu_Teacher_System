# Phase 0: 저장소 기반 (0.5~1일)

## 목표
빈 Next.js 앱 위에 **검증 장치가 모두 돌아가는 상태**를 만든다. 이후 Phase는 기능만 얹는다.

## 하지 않는 것
로그인, 테이블, 화면 디자인. (빈 셸 페이지 하나만)

## 1. 설치
```bash
pnpm create next-app@latest . --ts --app --eslint --src-dir --import-alias "@/*" --no-tailwind --use-pnpm
pnpm add drizzle-orm postgres zod @anthropic-ai/sdk server-only @supabase/ssr @supabase/supabase-js sharp exceljs
pnpm add -D drizzle-kit vitest @vitest/coverage-v8 @electric-sql/pglite @playwright/test prettier tsx dotenv
pnpm exec playwright install chromium
```
- 이미 있는 `README.md`, `AGENTS.md`, `.gitignore`는 덮어쓰지 않는다 (create-next-app이 물으면 유지)
- `package.json`에 `"packageManager": "pnpm@<설치한 버전>"` (CI의 pnpm 설정이 읽음), `.nvmrc`에 `22`
- `supabase init` → `supabase/config.toml` (CI e2e가 이 파일이 있으면 로컬 Supabase를 띄움)
- `tsconfig.json`: `"strict": true`, `"noUncheckedIndexedAccess": true`

## 2. package.json scripts (이름 그대로)
```json
{
  "dev": "next dev",
  "build": "next build",
  "start": "next start",
  "typecheck": "tsc --noEmit",
  "lint": "eslint .",
  "test": "vitest run --project unit",
  "test:guards": "vitest run --project guards",
  "test:e2e": "playwright test",
  "check:copy": "node scripts/check-copy.mjs",
  "verify": "node scripts/verify.mjs",
  "verify:fast": "node scripts/verify.mjs --fast",
  "screens": "node scripts/screens.mjs",
  "db:generate": "drizzle-kit generate",
  "db:migrate": "drizzle-kit migrate",
  "db:rollback": "node scripts/db-rollback.mjs",
  "db:seed": "tsx scripts/seed.ts",
  "eval": "tsx eval/run.ts"
}
```

## 3. 만들 파일
| 파일 | 내용 |
|---|---|
| `vitest.config.ts` | projects 2개: `unit`(`src/**/*.test.ts`, environment node), `guards`(`tests/guards/**/*.test.ts`). 경로 별칭 `@/` |
| `playwright.config.ts` | `testDir: tests/e2e`, `webServer: pnpm dev`, 기기 2개(390×844, 1366×900) |
| `drizzle.config.ts` | `schema: src/server/db/schema/index.ts`, `out: drizzle`, `schemaFilter: ['app']`, `dbCredentials.url: DATABASE_URL` |
| `src/server/env.ts` | Zod로 환경 변수 검증. `SKIP_ENV_VALIDATION=1`이면 건너뜀 (CI build용). `.env.example`의 모든 키 |
| `src/server/db/client.ts` | `postgres(DATABASE_URL, { prepare: false })` + `drizzle()`. `import 'server-only'` |
| `src/server/db/schema/index.ts` | `export const app = pgSchema('app')`와 모듈별 스키마 재내보내기 (Phase 0에는 비어 있음) |
| `src/server/db/test-db.ts` | PGlite로 새 DB를 만들고 `drizzle/*.sql`을 순서대로 적용해 돌려주는 `createTestDb()` (테스트 전용) |
| `scripts/db-rollback.mjs` | 마지막 적용 마이그레이션의 `drizzle/down/<태그>.down.sql` 실행 → `drizzle.__drizzle_migrations` 마지막 행 삭제. down 파일이 없으면 실패 |
| `scripts/seed.ts` | Phase 2부터 채움. 지금은 "seed 대상 없음" 출력 |
| `src/server/llm/index.ts` | `callStructured()` 내보내기. `LLM_MODE=mock` 또는 `NODE_ENV=test`면 mock |
| `src/server/llm/client.ts` | Anthropic SDK 호출 자리 (Phase 4에서 완성). 지금은 타입과 TODO 없이 `throw new Error('Phase 4')` |
| `src/server/llm/mock.ts` | 입력 해시로 정해진 가짜 출력을 돌려주는 함수 |
| `src/server/llm/types.ts` | `StructuredCall`, `StructuredResult<T>` 타입 (Phase 4 설계 3절) |
| `src/lib/josa.ts` | `hasBatchim(word)`, `withJosa(word, '은'|'는'|'이'|'가'|'을'|'를'|'와'|'과')`, `callName(givenName)` (민준 → 민준이, 서아 → 서아) |
| `src/lib/bytes.ts` | `lmsBytes(text)`: 한글 등 2바이트, ASCII 1바이트 (시안과 같은 계산) |
| `src/lib/date.ts` | `formatKoreanDate(date)` "2026년 12월 19일 (토)", `todayInSeoul()` |
| `src/styles/tokens.css` | 이미 있음. `src/app/layout.tsx`에서 불러옴 |
| `src/app/layout.tsx` | Noto Sans KR(`next/font/google`, 400, 700, 900), `lang="ko"` |
| `src/app/page.tsx` | "COSMO" 제목과 로그인 링크 자리만 |
| `tests/e2e/smoke.spec.ts` | 홈이 열리고 제목이 보임 |

## 4. 테스트
- `src/lib/josa.test.ts`: 민준(받침) → 민준이는 / 서아(없음) → 서아는 / 하늘(ㄹ받침) → 하늘이는 / 조사 4쌍 / 영문 이름이면 괄호 표기 `(은)는`
- `src/lib/bytes.test.ts`: "가a" = 3, 줄바꿈 1
- `src/server/db/test-db.test.ts`: PGlite DB가 만들어지고 `select 1` 성공
- 가드 테스트 6종: 대상 파일이 없어 대부분 건너뜀으로 통과

## 5. CI 확인
- `.github/workflows/ci.yml`이 `pnpm verify:fast`, `pnpm build` 통과 (`SKIP_ENV_VALIDATION=1`)
- e2e는 CI에서 Phase 1 이후 켠다 (지금은 로컬만)

## 작업 순서
| # | 작업 | 확인 |
|---|---|---|
| 1 | create-next-app, 의존성, tsconfig strict | `pnpm typecheck` |
| 2 | scripts, vitest(2 projects), playwright, prettier 설정 | `pnpm test`, `pnpm test:guards` 실행됨 |
| 3 | env.ts, db client, drizzle.config, `app` 스키마 | `pnpm typecheck` |
| 4 | test-db(PGlite), db-rollback 스크립트 | `test-db.test.ts` |
| 5 | lib: josa, bytes, date + 테스트 | `pnpm test` |
| 6 | llm 골격(index, types, mock, client 자리) | 가드 `boundaries` 통과 |
| 7 | layout, 폰트, tokens, 홈, smoke e2e | `pnpm test:e2e`, `pnpm screens -- --routes /` |
| 8 | CI 초록색 | GitHub Actions |

## 완료 기준
- `pnpm verify` 통과 (로컬), CI 통과
- `pnpm screens -- --routes /`가 캡처를 만들고 가로 스크롤 경고 없음

## 정할 것
| 항목 | 기본값 | 표시 |
|---|---|---|
| Node 버전 | 22 LTS (`.nvmrc`) | 기본값 |
| Supabase 프로젝트 | 개발용 1개 + 운영용 1개, 스펙트럼과 다른 프로젝트 | **멈춤** (계정, 지역, 요금제는 사용자가 만든다) |
| Vercel 프로젝트 | Phase 5 전에 연결 | 기본값 |
