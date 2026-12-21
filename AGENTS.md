# AGENTS.md: COSMO 플랫폼

모든 코딩 에이전트(Claude Code, Codex 등)가 따르는 공통 규칙이다. 이 파일은 지도다. 자세한 내용은 아래 문서에서 필요한 절만 읽는다.
하위 폴더에 `AGENTS.md`가 있으면 그 폴더를 작업할 때 함께 따른다. 둘이 다르면 더 가까운 파일이 우선한다.

## 무엇을 만드나
- 문해와 사유(대치본원, 분당)의 **강사 관리와 학부모 소통 플랫폼**
- 흐름: 강사가 수업 기록, 성적, 과제, 첨삭본 사진을 입력 → 강사가 주간 피드백을 쓰고(문장 모음) 승인 → 로그인 없는 토큰 링크 리포트 + 클래스데이 일괄 문자용 엑셀 → 월간 성장 리포트와 A4 PDF
- **AI API 없이 Phase 8까지 완성한다.** AI 초안과 손글씨 인식은 Phase 9(선택)에서만 (ADR 0009)
- 사용자: 강사(`teacher`), 지점장과 실장(`branch_manager`), 본사(`hq_admin`). **학부모 계정은 없다**
- 규모: 학생 약 100명, 지점 2곳, 1인 개발. **단순한 쪽을 고른다.** 추상화, 설정 옵션, 미래 대비 코드를 만들지 않는다
- 범위 밖: 채점(COSMO 스펙트럼은 별도 저장소, 결과만 읽는다), 교재 제작, 직접 문자 발송

## 짧은 명령 (사용자는 이것만 말한다)
| 사용자가 말하면 | 할 일 |
|---|---|
| `Phase N`, `Phase N 시작` | `docs/agent/runbook.md` 1절: 점검, 브랜치, 상태 파일, 작업 반복, 닫기와 보고서 |
| `이어서` | runbook 2절: `docs/runs/phase-N/state.md`에서 이어받기 |
| `병합` | runbook 4절 8~9번: CI 확인 후 한 번 묻고 main에 병합 |
| `점검`, `QA`, `리허설` (점검 Phase의 작업) | runbook 6절: 시나리오를 단계 테스트로 쓰고, 맥에서 한 단계씩 실험하고 고치는 5분 루프(`pnpm qa:try`), 미리보기에서 시나리오 전체로 닫기 |
| (마무리 구간 경고가 오면 스스로) | runbook 3절: 체크포인트 저장 후 세션 끝 |

**컨텍스트 아끼기:** 시안 HTML과 `node_modules/next/dist/docs/`는 통째로 읽지 않는다 (`grep`으로 찾아 필요한 부분만, Next 문서는 그 작업에 필요한 파일 하나). 필요한 문서 절만 읽고, 이미지는 화면 작업과 실패 증거에만 열고, 명령 출력은 줄여서 보고(`pnpm verify:fast`는 기본이 간결 모드), 작업 하나마다 커밋한다. **세션은 시간이 아니라 컨텍스트 토큰으로 끊는다: 200k에서 마무리(새 작업 시작 금지), 300k에서 정지. 커밋이나 완료 없이 12분이 지나면 훅이 알린다.** 숫자는 `.claude/budget.json`, 자세한 것은 runbook 0절과 ADR 0014.

## 지금 무엇을 하나
`docs/progress.md` 맨 위의 **현재 Phase**만 만든다. 그 Phase의 카드는 `docs/plan/phases.md`에 있다.

## 문서 지도
| 언제 | 읽을 문서 |
|---|---|
| Phase 시작, 완료 기준 확인 | `docs/plan/phases.md` (카드), `docs/plan/phases/phase-N-*.md` (상세 설계) |
| 화면 만들 때 | `docs/spec/teacher-screens.md`, `docs/spec/report-screens.md`, 시안 `docs/design/mockups/` |
| 클래스데이 엑셀 (가져오기, 내보내기) | `docs/spec/classday-formats.md` |
| 테이블 만들거나 바꿀 때 | `docs/spec/data-model.md` |
| 모듈 위치, 의존 방향 | `docs/architecture.md` |
| 왜 이렇게 정했나 | `docs/decisions/` (ADR) |
| 용어가 헷갈릴 때 | `docs/glossary.md` |
| 범위 밖 아이디어를 적을 곳 | `docs/plan/backlog.md` |
| 실행 절차, 보고서 양식, CI/CD | `docs/agent/runbook.md`, `docs/agent/report-template.md`, `docs/agent/cicd.md` |
| 점검 Phase, 점검 목록, 버그 기록 | `docs/plan/phases/phase-5.5-qa.md`, `docs/qa/` |

## 명령
| 명령 | 용도 | 비고 |
|---|---|---|
| `pnpm dev` | 개발 서버 | |
| `pnpm typecheck` | 타입 검사 | |
| `pnpm lint` | ESLint | |
| `pnpm test` | 단위 테스트 (AI 호출 없음) | 항상 통과 |
| `pnpm test:guards` | 불변 규칙 가드 테스트 | 지우거나 약화 금지 |
| `pnpm check:copy` | 학부모 문안 검사 (가운데점, 번역투, 비교 표현) | |
| `pnpm verify:fast` | typecheck + lint + test + guards + copy (간결 출력) | 작업 커밋마다 |
| `pnpm verify` | verify:fast + build + e2e | Phase 닫기 전 필수 |
| `pnpm screens` | 화면 캡처 (`artifacts/screens/`) | 시안과 비교할 때 |
| `pnpm qa:e2e` / `pnpm qa:dev` / `pnpm qa:local` | 점검: 미리보기에서 실행 / 맥에서 점검 DB로 개발 서버 / 그 서버에 점검 테스트 | 점검 Phase만. `docs/plan/phases/phase-5.5-qa.md` 3절 |
| `pnpm qa:doctor` / `pnpm qa:snap <경로> [계정]` | 점검: 세션 전 환경 진단(0 정상, 1 사람 일, 2 에이전트 일) / 화면의 버튼, 입력칸 이름 보기 | 점검 Phase 세션 시작마다, 시나리오 쓰기 전 |
| `pnpm qa:try "<단계>" [--preview]` | 점검: 시나리오 한 단계를 맥 개발 서버(또는 미리보기)에서 돌리고 결과만 짧게. 같은 단계 연속 실패를 셈 | 점검의 5분 루프. 기록은 하지 않음(기록은 `qa:e2e` + `qa.mjs sync`) |
| `pnpm scan:eval [-- 사진...]` | 원고지 스캔 지표 표: 줄 곧음, 줄 간격, 기울기, 선명도, 글자 대비 (사진 없이 돌리면 가짜 휜 원고지 장면). 결과 그림은 `artifacts/scan/` | 스캔(펴기) 고칠 때마다 |
| `pnpm db:seed` | 가짜 데이터 넣기 (`fixtures/`) | 로컬 DB만 |
| `pnpm db:generate` | 마이그레이션 생성 | |
| `pnpm db:migrate` / `pnpm db:rollback` | 적용, 되돌리기 | **실행 전 확인** |
| `pnpm eval -- --cases <파일>` | AI 초안 품질 검증 (Phase 9부터) | **API 비용 발생, 실행 전 확인** |

명령이 아직 없으면(Phase 0 전) `docs/plan/phases.md`의 Phase 0부터 한다.

## 디렉터리 지도
```
src/app/(auth)        로그인
src/app/(teacher)/t   강사 화면            → 하위 AGENTS.md
src/app/(admin)/admin 관리자 화면
src/app/r/[token]     학부모 리포트 페이지  → 하위 AGENTS.md
src/components/       ui(공통), teacher, report
src/server/           서버 전용 모듈 (import 'server-only')
  auth/ org/ audit/ roster/ lessons/ assessments/ assignments/
  feedback/           주간 피드백 작성, 검사, 호칭 (Phase 4)
  monthly/            월간 리포트 준비, 작성 (Phase 7)
  report/ export/ media/ quality/ analytics/ spectrum/ settings/
  intelligence/ llm/  AI 초안, Anthropic SDK (Phase 9 선택, 그전에는 만들지 않음)  → 하위 AGENTS.md
  db/                 Drizzle 스키마, 클라이언트  → 하위 AGENTS.md
src/lib/              브라우저와 서버 공용 순수 함수 (조사, 바이트 수, 날짜)
config/cosmo/         문안, 한도, 엑셀 매핑, 유효기간, 금지 표현, 리포트 구역
prompts/              버전 붙은 프롬프트 (Phase 9, 기존 버전 수정 금지)
eval/                 AI 품질 검증 사례와 결과 (Phase 9)
tests/guards/         불변 규칙 가드 테스트
tests/e2e/            Playwright
fixtures/             가짜 데이터만
drizzle/              마이그레이션
```

## 절대 규칙
1. **현재 Phase 밖 기능을 만들지 않는다.** 필요하면 `docs/plan/backlog.md`에 한 줄 제안으로 적는다.
2. **모든 데이터 조회는 `scopeFor(user)`를 거친다.** 예외는 `// scope-exempt: 이유` 주석을 단다. `tests/guards`가 강제한다.
3. **Phase 1~8에는 AI API 호출 코드를 만들지 않는다.** Phase 9에서 AI를 쓸 때도 학생 이름, 보호자 이름, 전화번호, 학교명은 넣지 않는다. AI 입력은 `src/server/intelligence/ai-input.ts`의 `toAiInput()`으로만 만들고, 이름 자리는 `{호칭}`으로 쓴다. 이를 확인하는 테스트를 지우거나 약화하지 않는다.
4. **숫자는 코드가 계산한다.** 점수, 비율, 추이, 완료율은 DB에서 집계해 숫자 칸에 보여 준다. (Phase 9) AI 출력에 입력값과 다른 숫자가 있으면 검증 실패로 둔다.
5. **학부모에게 보이는 문장은 `approved` 상태만 나간다.** 리포트 페이지, 엑셀, PDF 모두.
6. **문안, 글자 수 한도, 엑셀 열 매핑, 유효기간, 금지 표현, 리포트 구역 순서는 `config/cosmo/*.json`에서만 읽는다.** 코드에 하드코딩하지 않는다.
7. **승인, 수정, 내보내기, 삭제, 권한 변경은 `audit_logs`에 남긴다.**
8. **문자 발송 API 코드를 만들지 않는다.** 발송은 클래스데이 엑셀 업로드로 한다 (ADR 0002).
9. **고치지 않는 파일:** 기존 `prompts/*_vN.md`, 이미 적용된 `drizzle/*.sql`, `docs/design/mockups/*`. 새 버전 파일을 만든다.
10. **비밀값을 읽거나 출력하지 않는다.** `.env*`(`.env.example` 제외)를 열지 않는다. 로그에 학생 이름, 전화번호, 메모 원문, 사진 URL을 남기지 않는다.
11. **실제 학생 데이터를 저장소에 넣지 않는다.** `fixtures/`와 테스트는 가짜 이름과 `010-0000-00xx` 번호만 쓴다.

## AI 호출 규칙 (Phase 9, 선택 기능에서만)
- Phase 1~8에는 `@anthropic-ai/sdk` 의존성도, `src/server/llm/`도 만들지 않는다
- Anthropic SDK는 `src/server/llm/`에서만 부른다. 모델 ID는 환경 변수(`FEEDBACK_MODEL`, `MONTHLY_MODEL`, `VLM_MODEL`)로만 정한다
- 출력은 Structured Outputs(JSON Schema)로 받고 Zod로 다시 검증한다
- 바뀌지 않는 부분(지시문, 문체 규칙, 예시)을 앞에 두고 프롬프트 캐싱을 건다. 학생별 입력은 맨 뒤에 둔다
- 같은 (입력 해시, 프롬프트 버전, 모델) 조합은 저장된 결과를 다시 쓴다
- 하루 지출 한도(`DAILY_COST_LIMIT_USD`)를 넘으면 호출을 멈추고 화면에 알린다
- 모든 호출을 `ai_runs`에 기록한다: 모델, 프롬프트 버전, 입력 해시, 토큰(캐시 포함), 비용, 결과 상태
- 단위 테스트와 e2e에서 실제 API를 부르지 않는다. `src/server/llm/mock.ts`를 쓴다

## 학부모에게 나가는 문장 규칙
- 합니다체. 짧은 문장. 가운데점(·) 금지. 번역투(`~를 통해`, `~에 있어서`, `~적인 부분`) 금지
- 다른 학생이나 반 평균과 비교하지 않는다. 점수가 내려간 주는 평가하는 말 없이 숫자만 보여 준다
- 메모에 없는 사실을 지어내지 않는다. 보장, 단정 표현(`반드시`, `확실히 오릅니다`)을 쓰지 않는다
- 금지 표현 목록은 `config/cosmo/banned-phrases.json`. `pnpm check:copy`로 확인한다

## 작업 루프
1. **계획:** 관련 문서 절을 읽고 바꿀 파일, 확인 방법을 3~7줄로 먼저 적는다
2. **테스트 먼저:** 규칙이나 계산이 있으면 실패하는 테스트부터 쓴다
3. **작게 바꾼다:** 한 번에 한 모듈. 바꿀 때마다 `pnpm verify:fast`
4. **화면은 눈으로 확인한다:** `pnpm screens`로 휴대폰 390px, PC 1366px 캡처를 열어 시안과 비교한다
5. **커밋 전:** 작업 커밋은 `pnpm verify:fast`, Phase를 닫기 전에는 `pnpm verify`(빌드, e2e 포함)
6. **기록:** `docs/progress.md`에 한 일, 남은 일, 임시 결정을 적는다

## 완료 정의 (모든 작업)
- 작업: `pnpm verify:fast` 통과, 새 로직에 테스트가 있음 / Phase: `pnpm verify` 통과, 보고서 `docs/reports/phase-N.md`
- 바뀐 화면을 캡처해 확인함
- 마이그레이션이 있으면 적용과 되돌리기를 모두 확인함
- `docs/progress.md` 갱신, 새 결정은 `docs/decisions/`에 ADR

## 결정이 필요할 때
- **기본값으로 진행하고 기록:** 되돌리기 쉬운 것 (UI 배치, 내부 함수 구조, 라이브러리 선택 중 작은 것). `docs/progress.md`에 "임시 결정"으로 적는다
- **멈추고 묻는다:** 학부모에게 나가는 문안 구조, 개인정보 저장 방식, 데이터 삭제, 비용 한도, 권한 모델 변경, 외부 서비스 추가, 스펙트럼 저장소에 요청할 API

## 브랜치와 커밋
- 브랜치: `phase-N/<설계 파일 이름>` (예: `phase-2/roster`, preflight가 알려 줌)
- 커밋: `feat(roster): 명단 엑셀 가져오기` 형식. **작업 하나에 커밋 하나, 커밋마다 푸시** (CI가 작업 단위로 기록)
- `main`에 직접 푸시하지 않는다. 강제 푸시하지 않는다
- main 반영은 PR 병합으로만: CI 통과 + 사용자에게 한 번 확인 후 에이전트가 `gh pr merge --merge` (runbook 4절)

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
