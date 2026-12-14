# Phase 1: 인증, 권한, 조직 (3일)

## 목표
직원이 이메일 링크로 로그인하고, 역할에 따라 보이는 메뉴와 데이터가 달라진다. 모든 변경이 감사 로그에 남는다.

## 하지 않는 것
반, 학생 (Phase 2). 그래서 **강사의 담당 반 범위는 Phase 2에서 채운다** (Phase 1의 강사 scope는 빈 반 목록).

## 1. 테이블 (`src/server/db/schema/org.ts`, `audit.ts`)
```ts
export const staffRole = app.enum('staff_role', ['hq_admin', 'branch_manager', 'teacher']);

branches: id uuid pk default gen_random_uuid(), name text not null unique,
          phone text, address text, created_at timestamptz default now(), updated_at timestamptz default now()

staff:    id uuid pk, auth_user_id uuid unique null, email text not null unique (소문자로 저장),
          name text not null, role staff_role not null, branch_id uuid null references branches(id),
          active boolean not null default true, last_login_at timestamptz null, created_at, updated_at
          check: role = 'hq_admin' or branch_id is not null

audit_logs: id uuid pk, actor_staff_id uuid null references staff(id), action text not null,
            target_type text not null, target_id uuid null, branch_id uuid null,
            summary jsonb not null default '{}', created_at timestamptz default now()
            index (target_type, target_id), index (created_at desc)
```
- `staff.email`, `staff.name`은 직원 정보라 PII 표시는 하지 않되 로그에 쓰지 않는다
- 마이그레이션 `0001_org`와 `drizzle/down/0001_org.down.sql`

## 2. 서버 모듈
### `src/server/auth/types.ts`
```ts
export type Role = 'hq_admin' | 'branch_manager' | 'teacher';
export type Staff = { id: string; name: string; email: string; role: Role; branchId: string | null; active: boolean };
export type Scope =
  | { kind: 'all'; staffId: string }
  | { kind: 'branch'; staffId: string; branchId: string }
  | { kind: 'teacher'; staffId: string; branchId: string; classIds: string[] };
```

### `src/server/auth/session.ts`
| 함수 | 동작 |
|---|---|
| `getCurrentStaff(): Promise<Staff \| null>` | Supabase 세션의 이메일로 `staff` 조회. React `cache()`로 요청당 1번. 비활성이면 null |
| `requireStaff(): Promise<Staff>` | 없으면 `redirect('/login')` |
| `requireRole(...roles: Role[]): Promise<Staff>` | 역할이 아니면 `notFound()` (존재 자체를 숨김) |

### `src/server/auth/scope.ts`
| 함수 | 동작 |
|---|---|
| `scopeFor(staff): Promise<Scope>` | hq_admin → all, branch_manager → branch, teacher → teacher (`classIds`는 Phase 2에서 `staff_class_assignments`로 채움, Phase 1은 `[]`) |
| `branchCondition(scope, column)` | Drizzle `SQL` 조건. all이면 `sql\`true\``, 나머지는 `eq(column, branchId)` |
| `classCondition(scope, column)` | teacher면 `inArray(column, classIds)` (빈 배열이면 `sql\`false\``), branch면 Phase 2에서 반의 branch_id로 |
| `assertBranch(scope, branchId)` | 범위 밖이면 `notFound()` |

### `src/server/auth/login.ts` (Server Actions)
| 액션 | 동작 |
|---|---|
| `requestMagicLink(formData)` | 이메일 정규화 → 활성 직원이면 `signInWithOtp({ email, options: { emailRedirectTo: APP_URL + '/auth/callback' } })`. **직원이 아니어도 같은 안내 문구** ("등록된 이메일이면 로그인 링크를 보냈습니다"). `// scope-exempt: 로그인 전` |
| `signOut()` | 세션 종료 → `/login` |

### `src/app/auth/callback/route.ts`
코드 교환 → 이메일로 직원 조회 → 없거나 비활성이면 로그아웃 후 `/login?error=inactive` → `auth_user_id`가 비어 있으면 채움, `last_login_at` 갱신 → 역할별 이동 (teacher `/t`, 나머지 `/admin`).

### `src/middleware.ts`
`@supabase/ssr` 세션 갱신. `/t`, `/admin`은 세션 없으면 `/login`. 역할 검사는 레이아웃의 `requireRole`이 한다 (미들웨어에서 DB 조회 안 함).

### `src/server/audit/index.ts`
```ts
audit(db | tx, { actorStaffId, action: AuditAction, targetType, targetId?, branchId?, summary?: Record<string, string | number | boolean> }): Promise<void>
```
- `AuditAction` 유니언은 `src/server/audit/actions.ts`에 모은다. Phase 1: `staff.invite`, `staff.role_change`, `staff.deactivate`, `staff.reactivate`, `branch.create`, `branch.update`
- summary에 이름, 이메일, 전화번호를 넣지 않는다 (id와 바뀐 필드 이름, 전후 역할 정도)

### `src/server/org/` (조회와 Server Actions)
| 함수 | 권한 규칙 |
|---|---|
| `listBranches(scope)` | all: 전체 / branch, teacher: 자기 지점 |
| `createBranch(scope, input)`, `updateBranch(scope, id, input)` | hq_admin만 |
| `listStaff(scope)` | all: 전체 / branch: 자기 지점 / teacher: 접근 불가 |
| `inviteStaff(scope, { name, email, role, branchId })` | hq_admin: 모든 역할 / branch_manager: 자기 지점 teacher만. 이메일 중복이면 오류 |
| `changeRole(scope, staffId, role)` | hq_admin만. 마지막 hq_admin을 내리지 못함 |
| `setActive(scope, staffId, active)` | hq_admin: 누구나 / branch_manager: 자기 지점 teacher. 자기 자신은 못 함 |
- 모든 변경은 트랜잭션 안에서 `audit()`
- 입력 검증은 `src/server/org/schemas.ts` (Zod)

### `src/server/config/`
- `schemas.ts`: `config/cosmo/*.json` 8개의 Zod 스키마
- `index.ts`: JSON을 import해 검증한 `config` 객체 내보내기. 틀리면 모듈 로드 때 오류. 키 이름(이후 Phase가 그대로 씀): `config.messageFormat`, `config.bannedPhrases`, `config.phraseBank`, `config.classdayImport`, `config.classdayExport`, `config.share`, `config.reportSections`, `config.ai`(Phase 9)
- `index.test.ts`: 현재 파일들이 통과하는지

### `scripts/create-admin.ts` (`pnpm admin:create -- --email --name`)
첫 본사 계정을 만드는 유일한 방법 (화면 없음). 같은 이메일이 있으면 아무것도 안 함. package.json에 `"admin:create": "tsx scripts/create-admin.ts"` 추가.

## 3. 화면
| 라우트 | 권한 | 내용 |
|---|---|---|
| `/login` | 누구나 | 이메일 입력, 안내 문구, `?error=inactive` 안내 |
| `/t` (layout + page) | 모든 직원 | 강사 셸: 왼쪽 메뉴(시안 그대로, 이 Phase에서는 '홈'만), 상단 이름과 로그아웃. 홈 본문은 "담당 반이 아직 없습니다" |
| `/admin` (layout) | hq_admin, branch_manager | 관리자 셸: 메뉴 '지점'(hq만), '직원' |
| `/admin/branches` | hq_admin | 지점 표, 추가, 수정 |
| `/admin/staff` | hq_admin, branch_manager | 직원 표(이름, 이메일, 역할, 지점, 상태, 마지막 로그인), 초대, 역할 변경, 비활성 |
| `not-found.tsx`, `error.tsx` | | 문구만, 내부 정보 없음 |

- 메뉴 정의는 `src/components/teacher/nav.ts`, `src/components/admin/nav.ts`에 배열로. 항목을 Phase마다 추가한다 (만들지 않은 화면은 메뉴에 넣지 않음)
- 강사 셸 CSS는 시안 `COSMO_강사페이지_시안.html`의 `.side`, `.top`, `.nav`를 CSS Module로 옮긴다

## 4. 환경 변수 추가
`APP_URL` (`.env.example`에 추가). 운영 메일 발송은 '정할 것' 참고.

## 5. 테스트
| 테스트 | 확인 |
|---|---|
| `src/server/auth/scope.test.ts` (PGlite) | 지점 2곳, 역할 3종으로 `scopeFor` 결과와 `branchCondition` 결과 행 |
| `src/server/org/actions.test.ts` (PGlite) | 지점장이 본사 계정 초대 불가, 다른 지점 직원 안 보임, 자기 비활성 불가, 마지막 본사 강등 불가, 각 변경에 audit 1행 |
| `src/server/auth/login.test.ts` | 등록 안 된 이메일: 같은 문구, `signInWithOtp` 호출 안 함 (Supabase 클라이언트 mock) |
| `src/server/config/index.test.ts` | config 8개 통과, 일부러 틀린 값은 실패 |
| `tests/e2e/auth.spec.ts` | 로컬 Supabase 메일함(Mailpit API)에서 링크를 읽어 실제 로그인. 역할별 메뉴, 강사가 `/admin` 접근 시 404 |

e2e 도우미 `tests/e2e/helpers/login.ts`: `loginAs(page, email)` = 로그인 폼 제출 → Mailpit에서 최신 메일 링크 → 이동. **우회 로그인 코드는 만들지 않는다.**

## 작업 순서
| # | 작업 | 확인 |
|---|---|---|
| 1 | 로컬 Supabase: `pnpm add -D supabase --allow-build=supabase`(`pnpm-workspace.yaml`의 `onlyBuiltDependencies`에 들어감), `pnpm exec supabase init` → `supabase/config.toml` 커밋 | `pnpm exec supabase start` 후 `status`, CI '빌드, e2e'에서 로컬 Supabase가 뜸 |
| 2 | `/db-change`: branches, staff, audit_logs (+down) | 마이그레이션 적용, 되돌리기 |
| 3 | auth/types, scope + 테스트 | `scope.test.ts` |
| 4 | audit 모듈 + actions 목록 | 단위 테스트 |
| 5 | config 스키마와 로더 + 테스트 | `index.test.ts` |
| 6 | Supabase 클라이언트(server, middleware), session, login 액션, callback | `login.test.ts` |
| 7 | create-admin 스크립트 | 로컬에서 본사 계정 생성 |
| 8 | org 조회와 액션 + 테스트 | `actions.test.ts` |
| 9 | 로그인 화면 (`/login`, 이메일 폼, `?error=inactive` 안내) | `pnpm verify:fast`, 캡처 |
| 10 | 강사 셸 (`nav.ts`, `/t` 레이아웃: 사이드바, 상단 이름과 로그아웃, 홈 '담당 반이 아직 없습니다') | `/ui-check` (시안 왼쪽 메뉴와 비교) |
| 11 | 관리자 셸 (`/admin` 레이아웃, 메뉴: 지점은 본사만, 직원) + `not-found`, `error` | `pnpm verify:fast`, 캡처 |
| 12 | 지점, 직원 화면 | `/ui-check` |
| 13 | e2e auth | `pnpm test:e2e` |

## 완료 기준
- 역할 3종 계정이 로그인해 각자 다른 메뉴를 봄
- 강사가 `/admin` 주소로 들어가면 404, 지점장 직원 목록에는 자기 지점만
- 비활성 계정은 로그인 링크를 눌러도 들어오지 못함
- 역할 변경, 비활성이 audit_logs에 남음

## 정할 것
| 항목 | 기본값 | 표시 |
|---|---|---|
| 운영 로그인 메일 발송 | Supabase 기본 메일은 시간당 발송 수가 적어 운영에 못 씀. 외부 SMTP(예: Resend)를 Supabase Auth에 연결 | **멈춤** (외부 서비스 추가) |
| 로그인 유지 기간 | Supabase 기본값 | 기본값 |
| 지점장도 강사 화면을 쓰나 | 쓴다 (자기 지점 모든 반을 보는 scope) | 기본값 |
