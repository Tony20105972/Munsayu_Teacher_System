# Munsayu_Teacher_System (COSMO 플랫폼)

문해와 사유 강사 관리와 학부모 소통 플랫폼. 강사가 수업 기록, 성적, 과제, 첨삭본 사진을 입력하고 주간 피드백을 써서 승인하면, 토큰 링크 리포트와 클래스데이 문자용 엑셀로 나간다. AI 없이 Phase 8까지 완성하고, AI 초안은 Phase 9(선택)이다.

## 처음 보는 사람 (사람, 에이전트 모두)
1. `AGENTS.md`: 규칙과 지도 (Claude Code는 `CLAUDE.md`가 이를 불러온다)
2. `docs/progress.md`: 현재 Phase와 다음 할 일
3. `docs/plan/phases.md`: Phase별 만드는 것과 완료 기준
4. `docs/design/mockups/`: 화면 시안 (브라우저로 열기)

## 코딩 에이전트에게 시킬 때
| 하고 싶은 것 | Claude Code | Codex |
|---|---|---|
| Phase 시작 | `/phase 0` | `Phase 0 시작` |
| 끊긴 데서 이어서 | `/resume` | `이어서` |
| 사람 없이 끝까지 | `scripts/agent/loop.sh 0` | `AGENT=codex scripts/agent/loop.sh 0` |

Phase가 끝나면 `docs/reports/phase-N.md` 보고서와 PR이 생긴다. 자세한 것은 `docs/agent/prompts.md`, `docs/agent/runbook.md`.

## 하네스 구성
| 장치 | 위치 | 하는 일 |
|---|---|---|
| 규칙 지도 | `AGENTS.md`, 폴더별 `AGENTS.md` 4곳 | 공통 규칙, 위험 폴더 규칙 |
| 보호 훅 | `.claude/hooks/protect-files.mjs` | 비밀값, 기존 프롬프트, 적용된 마이그레이션, 시안 수정 차단 |
| 경로별 규칙 | `.claude/rules/` | 해당 폴더 작업 때만 붙는 규칙 |
| 스킬 | `.claude/skills/` | Phase 실행, 이어서, 체크포인트, 닫기와 보고서, DB 변경, 프롬프트 버전, eval, 화면 확인 |
| 점검 에이전트 | `.claude/agents/` | 권한, 개인정보, 문안, 사양 (읽기 전용) |
| 가드 테스트 | `tests/guards/` | AI에 이름 금지, scope 필수, approved만, 발송 API 금지, 의존 방향, 가짜 데이터 |
| 문안 검사 | `scripts/check-copy.mjs` | 가운데점, 번역투, 비교, 보장 표현 |
| 한 번에 검증 | `scripts/verify.mjs` | `pnpm verify`, `pnpm verify:fast` |
| 화면 캡처 | `scripts/screens.mjs` | 구현과 시안을 같은 크기로 캡처 |
| 실행 스크립트 | `scripts/agent/` | 시작 점검, 상태 파일, 보고서 사실 모음, 자동 이어 달리기 |
| 컨텍스트 한도 | `.claude/hooks/budget.mjs`, `.claude/budget.json` | 경고 후 체크포인트, 넘으면 정지하고 새 세션에서 이어서 |
| CI/CD | `.github/workflows/` | 푸시마다 변경 감시와 검증, PR 댓글, main 실패 이슈, 야간 점검, 승인 후 DB 배포 (`docs/agent/cicd.md`) |
