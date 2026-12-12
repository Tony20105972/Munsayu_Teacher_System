# Phase 0: 저장소 기반 (0.5~1일)

## 목표
빈 Next.js 앱 위에 **검증 장치가 모두 돌아가는 상태**를 만든다. 이후 Phase는 기능만 얹는다.

## 하지 않는 것
로그인, 테이블, 화면 디자인 (빈 셸 페이지 하나만). AI 관련(`@anthropic-ai/sdk`, `src/server/llm`)은 Phase 9(선택)에서.

## 1. 설치
`create-next-app`은 비어 있지 않은 폴더에서 실행을 거부한다 (2026-12-12 확인: `AGENTS.md`, `config/`, `src/` 등 기존 파일을 나열하고 멈춤). **빈 임시 폴더에 만들고 필요한 파일만 옮긴다.**
```bash
pnpm dlx create-next-app@latest /tmp/cosmo-scaffold --ts --app --eslint --src-dir --import-alias "@/*" --no-tailwind --use-pnpm --skip-install --disable-git --yes
```
| 임시 폴더의 파일 | 처리 |
|---|---|
| `package.json` | 옮긴 뒤 `name`을 `cosmo`로, scripts는 2절로 바꾼다. `packageManager` 유지 |
| `pnpm-workspace.yaml` | 옮긴다 (pnpm 10의 설치 스크립트 허용, 차단 목록이 여기에 있다) |
| `tsconfig.json` | 옮긴 뒤 `"noUncheckedIndexedAccess": true` 추가 (`strict`는 이미 켜짐) |
| `next.config.ts` | 옮긴 뒤 `cacheComponents`, `partialPrefetching` 두 줄을 지워 빈 설정으로 ('정할 것' 표). `partialPrefetching`만 남기면 빌드가 "requires `cacheComponents`" 오류로 멈춘다 (2026-12-12 확인) |
| `eslint.config.mjs` | 옮긴 뒤 3-1절 내용을 더한다 |
| `next-env.d.ts`, `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/globals.css`, `src/app/favicon.ico` | 옮긴다. layout, page는 3절대로 고친다. `page.module.css`, `public/*.svg`는 버린다 |
| `.gitignore` | **옮기지 않는다.** 그 파일의 `.env*` 줄이 `.env.example`까지 무시한다. 기존 `.gitignore`에 `/.next/`, `/out/`, `/coverage`, `*.tsbuildinfo`, `.vercel`만 더한다 |
| `AGENTS.md` | **옮기지 않는다.** 그 안의 `<!-- BEGIN:nextjs-agent-rules -->` ~ `<!-- END:nextjs-agent-upgrade -->` 블록만 루트 `AGENTS.md` 맨 끝에 붙인다. `next dev`가 이 블록을 다시 써 넣기 때문에 커밋해 두어야 작업 트리가 깨끗하다 |
| `README.md` | 버린다 (기존 유지) |

```bash
pnpm install
pnpm add drizzle-orm postgres zod server-only @supabase/ssr @supabase/supabase-js sharp exceljs @fontsource/noto-sans-kr
pnpm add -D drizzle-kit vitest @vitest/coverage-v8 @electric-sql/pglite @playwright/test prettier tsx dotenv globals
pnpm exec playwright install chromium   # 브라우저를 받을 수 없는 작업 공간이면 건너뛰고 e2e는 CI에서 확인
```
- `@types/node`는 `^22`로 맞춘다. `.nvmrc`에 `22`
- `sharp`는 미리 빌드된 바이너리를 쓰므로 `pnpm-workspace.yaml`의 차단 목록(`ignoredBuiltDependencies`)에 있어도 된다
- `supabase init`(로컬 Supabase 설정)은 **Phase 1 첫 작업**으로 옮겼다. CI는 `supabase/config.toml`이 없으면 로컬 Supabase를 띄우지 않는다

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
| `src/server/db/test-db.ts` | PGlite로 새 DB를 만들고 마이그레이션을 적용해 돌려주는 `createTestDb()` (테스트 전용). 적용 방식은 3-2절 |
| `scripts/db-rollback.mjs` | 마지막 적용 마이그레이션의 `drizzle/down/<태그>.down.sql` 실행 → `drizzle.__drizzle_migrations` 마지막 행 삭제. down 파일이 없으면 실패 |
| `scripts/seed.ts` | Phase 2부터 채움. 지금은 "seed 대상 없음" 출력 |
| `src/lib/josa.ts` | `hasBatchim(word)`, `withJosa(word, '은'|'는'|'이'|'가'|'을'|'를'|'와'|'과')`, `callName(givenName)` (민준 → 민준이, 서아 → 서아) |
| `src/lib/bytes.ts` | `lmsBytes(text)`: 한글 등 2바이트, ASCII 1바이트 (시안과 같은 계산) |
| `src/lib/date.ts` | `formatKoreanDate(date)` "2026년 12월 19일 (토)", `todayInSeoul()` |
| `src/styles/tokens.css` | 이미 있음. `src/app/layout.tsx`에서 불러옴 |
| `src/app/layout.tsx` | `import '@fontsource/noto-sans-kr/400.css'`, `700.css`, `900.css` (폰트를 저장소 의존성으로 둔다. `next/font/google`은 빌드 때 구글에서 받아 와서 외부 접속이 막힌 환경에서 빌드가 실패한다. 2026-12-12 확인: 구글 접속이 막힌 작업 공간에서 이 방식으로 Next 16.5 빌드 성공, 글자 범위별 woff2 372개가 묶이고 브라우저는 쓰는 범위만 받는다). `tokens.css`의 글꼴 이름을 `'Noto Sans KR'`로 맞춘다. `lang="ko"` |
| `src/app/page.tsx` | "COSMO" 제목과 로그인 링크 자리만 |
| `tests/e2e/smoke.spec.ts` | 홈이 열리고 제목이 보임 |

### 3-1. ESLint 범위
`eslint .`은 Next 규칙을 Node 스크립트(`scripts/`, `.claude/hooks/`, `*.mjs`)에도 적용해 처음부터 오류가 날 수 있다. `eslint.config.mjs`에 더한다:
```js
import globals from "globals";
// defineConfig([...]) 안에, 템플릿의 globalIgnores를 이것으로 바꾸고 아래 블록을 더한다
globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts", "artifacts/**", "coverage/**",
  "playwright-report/**", "docs/design/mockups/**", "drizzle/**"]),
{ files: ["scripts/**/*.{js,mjs}", ".claude/**/*.mjs", "*.config.{js,mjs}"],
  languageOptions: { globals: { ...globals.node } } },
```
- 2026-12-12 확인: 이 설정으로 지금의 하네스 스크립트 전체가 오류 0, 경고 1(`scripts/agent/state.mjs` 60행 `no-unused-expressions`). 경고는 `eslint .`을 실패시키지 않는다
- 하네스 스크립트(`scripts/agent/`, `scripts/ci/`, `.claude/hooks/`)는 lint 때문에 고치지 않는다. 새 오류가 나오면 위 Node 블록에 `rules`로 끄고 이유를 주석으로 단다 (하네스 동작을 바꾸지 않기 위해)

### 3-2. PGlite에 마이그레이션 넣기 (`createTestDb()`)
1. `new PGlite()` (메모리), `drizzle({ client })` (`drizzle-orm/pglite`)
2. `drizzle/meta/_journal.json`의 `entries`를 `idx` 순서로 읽어 `drizzle/<tag>.sql`을 연다 (파일 이름 정렬에 기대지 않는다)
3. 파일 내용을 `--> statement-breakpoint`로 잘라 빈 조각은 버리고 한 문장씩 `client.exec()`
4. 마이그레이션이 없으면(Phase 0) 빈 DB를 돌려준다. `app` 스키마는 첫 마이그레이션의 `CREATE SCHEMA "app"`이 만든다 (drizzle-kit이 `pgSchema('app')`을 보고 맨 앞에 넣는다)
5. 테스트마다 새 DB (공유하지 않는다). 끝나면 `client.close()`
- 2026-12-12 확인: `pgSchema('app')` 테이블 2개로 drizzle-kit이 만든 SQL(`CREATE SCHEMA "app";` → `--> statement-breakpoint` → 테이블)을 이 방식으로 PGlite 0.6에 넣어 `app.branches`, `app.staff` 생성, `select 1` 성공

## 4. 테스트
- `src/lib/josa.test.ts`: 민준(받침) → 민준이는 / 서아(없음) → 서아는 / 하늘(ㄹ받침) → 하늘이는 / 조사 4쌍 / 영문 이름이면 괄호 표기 `(은)는`
- `src/lib/bytes.test.ts`: "가a" = 3, 줄바꿈 1
- `src/server/db/test-db.test.ts`: PGlite DB가 만들어지고 `select 1` 성공 / 임시 폴더의 가짜 journal과 SQL 2개(`--> statement-breakpoint` 포함, 첫 파일에 `CREATE SCHEMA "app"`)를 journal 순서대로 적용하면 `app` 스키마의 테이블이 생김
- 가드 테스트 6종: 대상 파일이 없어 대부분 건너뜀으로 통과

## 5. CI 확인
- `.github/workflows/ci.yml`이 `pnpm verify:fast`, `pnpm build` 통과 (`SKIP_ENV_VALIDATION=1`)
- e2e는 CI에서 Phase 1 이후 켠다 (지금은 로컬만)

## 작업 순서
| # | 작업 | 확인 |
|---|---|---|
| 1 | 임시 폴더에 create-next-app → 필요한 파일만 옮김(1절 표), 의존성, tsconfig, Next 에이전트 블록을 AGENTS.md에 | `pnpm typecheck` |
| 2 | scripts, vitest(2 projects), playwright, prettier, ESLint 범위(3-1절) | `pnpm lint`, `pnpm test`, `pnpm test:guards` 실행됨 |
| 3 | env.ts, db client, drizzle.config, `app` 스키마 | `pnpm typecheck` |
| 4 | test-db(PGlite), db-rollback 스크립트 | `test-db.test.ts` |
| 5 | lib: josa, bytes, date + 테스트 | `pnpm test` |
| 6 | layout, 폰트(`@fontsource`), tokens, 홈, smoke e2e | `pnpm build`, `pnpm test:e2e`, `pnpm screens -- --routes /` (브라우저 없는 작업 공간이면 CI의 '빌드, e2e') |
| 7 | CI 초록색 | GitHub Actions |

## 완료 기준
- `pnpm verify` 통과 (로컬), CI 통과. 브라우저를 받을 수 없는 작업 공간에서는 `pnpm verify:fast` + `pnpm build` 로컬 통과와 CI '빌드, e2e' 통과로 대신한다
- `git status`가 깨끗함 (`next dev`를 한 번 띄운 뒤에도 AGENTS.md가 바뀌지 않음)
- `pnpm screens -- --routes /`가 캡처를 만들고 가로 스크롤 경고 없음

## 정할 것
| 항목 | 기본값 | 표시 |
|---|---|---|
| Node 버전 | 22 LTS (`.nvmrc`) | 기본값 |
| `cacheComponents`, `partialPrefetching` (Next 16 템플릿 기본값 켜짐) | **둘 다 끔.** 쿠키 로그인, 토큰 리포트처럼 요청마다 다른 화면이 대부분이라 캐시 경계를 따로 관리할 이유가 없다 | 기본값 |
| 한글 폰트 | `@fontsource/noto-sans-kr` 400, 700, 900 (글자 범위별로 나뉜 파일이라 쓰는 글자만 받는다) | 기본값 |
| Supabase 프로젝트 | 개발용 1개 + 운영용 1개, 스펙트럼과 다른 프로젝트 | **멈춤** (계정, 지역, 요금제는 사용자가 만든다) |
| Vercel 프로젝트 | Phase 5 전에 연결 | 기본값 |
