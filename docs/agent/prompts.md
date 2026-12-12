# 복사해서 쓰는 명령

## Claude Code (대화형)
| 하고 싶은 것 | 입력 |
|---|---|
| Phase 시작 | `/phase 0` |
| 끊긴 데서 이어서 | `/resume` (또는 `이어서`) |
| 지금 상태 보기 | `/resume` 첫 줄만 보고 멈추려면 `상태만` |
| 보고서 다시 만들기 | `/phase-close` |

## Codex (대화형)
| 하고 싶은 것 | 입력 |
|---|---|
| Phase 시작 | `Phase 0 시작` |
| 이어서 | `이어서` |

Codex는 `AGENTS.md`의 '짧은 명령' 표를 보고 `docs/agent/runbook.md`를 따른다.

## 자동 실행 (사람 없이 세션을 이어 달림)
```bash
scripts/agent/loop.sh 3            # Claude Code로 Phase 3을 끝까지 (최대 8세션)
AGENT=codex scripts/agent/loop.sh 3
MAX_RUNS=12 scripts/agent/loop.sh 3
```
- 세션마다 컨텍스트가 새로 시작되고, 상태 파일(`docs/runs/phase-3/state.md`)로 이어받는다
- 멈춤 항목이 있으면 `blocked`로 멈춘다. `docs/runs/phase-3/answers.md`에 답을 쓰고 다시 실행

## 멈춤 항목 답 쓰는 법 (`docs/runs/phase-N/answers.md`)
```markdown
- 운영 로그인 메일 발송: Resend 사용, 발신 주소 no-reply@학원도메인
- 하루 비용 한도: 3달러
```
