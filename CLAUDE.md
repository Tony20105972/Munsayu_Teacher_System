@AGENTS.md

# Claude Code 전용 안내

공통 규칙은 위 `AGENTS.md`, 실행 절차는 `docs/agent/runbook.md`. 여기에는 Claude Code에서만 쓰는 장치를 적는다.

## 짧은 명령
| 입력 | 하는 일 |
|---|---|
| `/phase N` (또는 "Phase N") | 점검 → 브랜치 → 상태 파일 → 작업 반복(작업마다 커밋, 푸시) → 닫기와 보고서, PR |
| `/resume` (또는 "이어서") | 상태 파일에서 이어받기. 새 세션의 첫 명령 |
| `/checkpoint` | 컨텍스트 경고나 세션 작업 한도(기본 3개)가 오면 저장하고 세션 끝내기 |
| `/phase-close` (또는 "병합") | 완료 기준 확인, 점검 에이전트, 보고서 `docs/reports/phase-N.md`, PR, CI 통과 후 한 번 확인받고 main 병합 |
| `/db-change` | 스키마 → 생성 → 적용 → 되돌리기 확인 |
| `/prompt-bump` | 프롬프트 새 버전과 eval 비교 (Phase 9) |
| `/run-eval` | AI 품질 검증, 비용 확인 후 (Phase 9) |
| `/ui-check` | 구현 화면과 시안을 같은 크기로 캡처해 비교 |

## 컨텍스트와 실행 시간
- 세션을 시작하면 훅이 진행 중인 Phase 상태 몇 줄을 넣어 준다. 문서를 처음부터 읽지 않는다
- 컨텍스트가 `.claude/budget.json`의 비율(warnRatio × contextWindow)을 넘으면 경고: 지금 작업만 끝내고 `/checkpoint`
- 비율(stopRatio × contextWindow)을 넘으면 체크포인트에 필요한 도구(상태 파일, 커밋, 푸시) 말고는 훅이 막는다. 새 세션에서 `/resume`
- 토큰과 별개로 한 세션에서 작업을 `tasksPerSession`개(기본 3)까지만 끝낸다. `state.mjs done`이 "세션 작업 한도"를 알리면 `/checkpoint` 후 세션을 끝낸다
- 작업이 바뀌면 `/clear`. 넓은 검색은 탐색 하위 에이전트에게 맡기고 결론만 받는다
- 사람 없이 끝까지: `scripts/agent/loop.sh N` (세션마다 새 컨텍스트)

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
| `budget.mjs` | 도구 쓰기 전후 | 컨텍스트 경고와 정지 |
| `session-start.mjs` | 세션 시작 | 진행 중인 Phase 상태 주입 |
| `format.mjs` | 파일 고친 뒤 | Prettier (없으면 건너뜀) |

훅에 막히면 우회하지 말고 이유를 사용자에게 알린다.

## 경로별 규칙 (`.claude/rules/`)
해당 경로 파일을 다룰 때 자동으로 붙는다: AI 피드백, DB, 리포트 페이지, 강사 화면, 사진과 미디어.
