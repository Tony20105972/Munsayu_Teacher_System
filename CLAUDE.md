@AGENTS.md

# Claude Code 전용 안내

공통 규칙은 위 `AGENTS.md`, 실행 절차는 `docs/agent/runbook.md`. 여기에는 Claude Code에서만 쓰는 장치를 적는다.

## 짧은 명령
| 입력 | 하는 일 |
|---|---|
| `/phase N` (또는 "Phase N") | 점검 → 브랜치 → 상태 파일 → 작업 반복(작업마다 커밋, 푸시) → 닫기와 보고서, PR |
| `/resume` (또는 "이어서") | 상태 파일에서 이어받기. 새 세션의 첫 명령 |
| `/checkpoint` | 마무리 구간 경고(훅 메시지 "컨텍스트")가 오면 저장하고 세션 끝내기. 사용자는 그다음 `/clear` 후 `이어서` |
| `/qa` (또는 "점검", "리허설") | 점검 Phase: 세션 시작은 `pnpm qa:doctor` + `qa.mjs brief`. 맥에서 한 단계씩 `pnpm qa:try`로 실험하고 고치는 5분 루프, 미리보기에서 시나리오 전체로 닫기(`qa:e2e` + `qa.mjs sync`) |
| `/qa-write` | 점검 시나리오를 단계 테스트로 쓰기: 앞 단계 값 저장, 저장한 로그인, `pnpm qa:snap`으로 화면 이름, 주소로 찾아가기, 고정 대기 금지 |
| `/qa-triage` | 점검 실패 가르기(테스트, 데이터, 앱, 환경), 앱 결함은 `qa.mjs fail` 먼저, 같은 단계 3번째 실패나 10분이면 보류 |
| `/phase-close` (또는 "병합") | 완료 기준 확인, 점검 에이전트, 보고서 `docs/reports/phase-N.md`, PR, CI 통과 후 한 번 확인받고 main 병합 |
| `/db-change` | 스키마 → 생성 → 적용 → 되돌리기 확인 |
| `/prompt-bump` | 프롬프트 새 버전과 eval 비교 (Phase 9) |
| `/run-eval` | AI 품질 검증, 비용 확인 후 (Phase 9) |
| `/ui-check` | 구현 화면과 시안을 같은 크기로 캡처해 비교 |

## 컨텍스트와 실행 시간
- 세션을 시작하면 훅이 진행 중인 Phase 상태 몇 줄을 넣어 준다. 문서를 처음부터 읽지 않는다
- 한도는 `.claude/budget.json` (ADR 0014). 시간이 아니라 컨텍스트 토큰으로 끊는다
  - **마무리** `min(warnTokens 200k, 창의 50%)`: 지금 작업만 끝내고 커밋 → `/checkpoint`. 새 작업 시작 금지
  - **정지** `min(stopTokens 300k, 창의 70%)`: 체크포인트에 필요한 도구(상태 파일, `docs/qa/`, 커밋, 푸시)만 허용. 새 세션에서 `/resume`
  - **진척 감시** 커밋이나 완료(`state.mjs done/progress`, `qa.mjs pass/fail/hold/fixed/sync`) 없이 12분: 알림만. 빌드, 테스트, CI, 배포 대기 시간은 빼고 잰다
  - **막힘** 3세션 연속 진척 없음: `state.mjs session-end`가 `blocked`
- 모델을 바꾸면 훅이 한 번 알린다. `/context`로 창 크기를 보고 `contextWindow`, `calibratedModel`을 맞춘다
- 작업이 바뀌면 `/clear`. **세션을 끝낸 뒤(체크포인트) 같은 대화로 이어 가지 않는다**: `/clear` 후 `이어서`. 훅이 같은 대화에서의 재시작을 막고, 이미 마무리 구간으로 시작한 대화는 알린다
- 넓은 검색과 점검 에이전트는 하위 에이전트에게 맡기고 결론만 받는다
- 사람 없이 끝까지: `scripts/agent/loop.sh N` (세션마다 새 컨텍스트)
- 1주에 한 번 `node scripts/agent/state.mjs stats`로 세션 길이, 끝 토큰, 끝난 이유를 보고 숫자를 맞춘다

## 점검 에이전트 (`.claude/agents/`, 모두 읽기 전용)
| 에이전트 | 점검 내용 |
|---|---|
| `scope-auditor` | `scopeFor` 우회, 다른 강사 반 데이터 노출 |
| `pii-auditor` | 학생 이름, 전화번호가 AI 요청, 로그, URL로 새는지 |
| `copy-reviewer` | 학부모 문장: 번역투, 가운데점, 비교, 평가 표현 |
| `spec-checker` | 구현이 사양 문서, 시안과 다른 곳 |

## 훅 (`.claude/hooks/`)
| 훅 | 언제 | 하는 일 |
|---|---|---|
| `protect-files.mjs` | 도구 쓰기 전 | `.env*`, 기존 프롬프트, 적용된 마이그레이션, 시안 수정과 main 푸시, 강제 푸시 차단. 문안 구조, 가드 수정은 확인 |
| `budget.mjs` | 도구 쓰기 전후 | 컨텍스트 마무리와 정지, 진척 감시, 세션 끝 토큰 기록 |
| `session-start.mjs` | 세션 시작 | 진행 중인 Phase 상태 주입 |
| `format.mjs` | 파일 고친 뒤 | Prettier (없으면 건너뜀) |

훅에 막히면 우회하지 말고 이유를 사용자에게 알린다.

## 경로별 규칙 (`.claude/rules/`)
해당 경로 파일을 다룰 때 자동으로 붙는다: AI 피드백, DB, 리포트 페이지, 강사 화면, 사진과 미디어.
