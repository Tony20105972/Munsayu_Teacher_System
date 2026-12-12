@AGENTS.md

# Claude Code 전용 안내

공통 규칙은 위 `AGENTS.md`다. 여기에는 Claude Code에서만 쓰는 장치를 적는다.

## 시작할 때
- `docs/progress.md` 맨 위를 읽고 현재 Phase와 다음 할 일을 확인한다
- 새 Phase는 `/phase-start`, 끝낼 때는 `/phase-close`
- 작업이 바뀌면 `/clear`로 맥락을 비운다. 필요한 내용은 문서와 진행표에 있다

## 스킬 (`.claude/skills/`)
| 스킬 | 언제 |
|---|---|
| `/phase-start` | Phase 시작: 카드 읽기, 작업 쪼개기, 브랜치 |
| `/phase-close` | 완료 기준 점검, 점검 에이전트 실행, 진행표 갱신, 보고 |
| `/db-change` | 테이블 추가, 변경: 스키마 → 생성 → 적용 → 되돌리기 확인 |
| `/prompt-bump` | 프롬프트 새 버전 만들고 eval로 비교 |
| `/run-eval` | AI 피드백 품질 검증 (비용 확인 후) |
| `/ui-check` | 화면 캡처 후 시안과 나란히 비교 |

## 점검 에이전트 (`.claude/agents/`, 모두 읽기 전용)
| 에이전트 | 점검 내용 |
|---|---|
| `scope-auditor` | `scopeFor` 우회, 다른 강사 반 데이터 노출 |
| `pii-auditor` | 학생 이름, 전화번호가 AI 요청, 로그, URL로 새는지 |
| `copy-reviewer` | 학부모 문장: 번역투, 가운데점, 비교, 평가 표현 |
| `spec-checker` | 구현이 사양 문서, 시안과 다른 곳 |

Phase를 닫기 전에 해당되는 에이전트를 돌린다. 에이전트는 파일을 고치지 않고 목록만 낸다.

## 훅 (`.claude/hooks/`)
- `protect-files.mjs`: `.env*`, 기존 프롬프트 버전, 적용된 마이그레이션, 시안 파일 수정을 막는다. `config/cosmo/message-format.json` 수정은 확인을 받는다
- `format.mjs`: 파일을 고친 뒤 Prettier로 정리한다 (없으면 건너뜀)
- 훅에 막히면 우회하지 말고 이유를 사용자에게 알린다

## 경로별 규칙 (`.claude/rules/`)
해당 경로 파일을 다룰 때 자동으로 붙는다: AI 피드백, DB, 리포트 페이지, 강사 화면, 사진과 미디어.
