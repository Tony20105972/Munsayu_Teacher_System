# Munsayu_Teacher_System (COSMO 플랫폼)

문해와 사유 강사 관리와 학부모 소통 플랫폼. 강사가 수업 기록, 성적, 과제, 첨삭본 사진을 입력하면 AI가 주간 피드백 초안을 만들고, 강사가 승인한 내용이 토큰 링크 리포트와 클래스데이 문자용 엑셀로 나간다.

## 처음 보는 사람 (사람, 에이전트 모두)
1. `AGENTS.md`: 규칙과 지도 (Claude Code는 `CLAUDE.md`가 이를 불러온다)
2. `docs/progress.md`: 현재 Phase와 다음 할 일
3. `docs/plan/phases.md`: Phase별 만드는 것과 완료 기준
4. `docs/design/mockups/`: 화면 시안 (브라우저로 열기)

## 코딩 에이전트에게 시킬 때
```
AGENTS.md와 docs/progress.md를 읽고 /phase-start 0 으로 시작해 줘.
```
Codex는 `AGENTS.md`를 바로 읽는다. Claude Code는 스킬(`/phase-start`, `/phase-close`, `/db-change`, `/prompt-bump`, `/run-eval`, `/ui-check`)과 점검 에이전트를 함께 쓴다.

## 하네스 구성
| 장치 | 위치 | 하는 일 |
|---|---|---|
| 규칙 지도 | `AGENTS.md`, 폴더별 `AGENTS.md` 4곳 | 공통 규칙, 위험 폴더 규칙 |
| 보호 훅 | `.claude/hooks/protect-files.mjs` | 비밀값, 기존 프롬프트, 적용된 마이그레이션, 시안 수정 차단 |
| 경로별 규칙 | `.claude/rules/` | 해당 폴더 작업 때만 붙는 규칙 |
| 스킬 | `.claude/skills/` | Phase 시작과 닫기, DB 변경, 프롬프트 버전, eval, 화면 확인 |
| 점검 에이전트 | `.claude/agents/` | 권한, 개인정보, 문안, 사양 (읽기 전용) |
| 가드 테스트 | `tests/guards/` | AI에 이름 금지, scope 필수, approved만, 발송 API 금지, 의존 방향, 가짜 데이터 |
| 문안 검사 | `scripts/check-copy.mjs` | 가운데점, 번역투, 비교, 보장 표현 |
| 한 번에 검증 | `scripts/verify.mjs` | `pnpm verify`, `pnpm verify:fast` |
| 화면 캡처 | `scripts/screens.mjs` | 구현과 시안을 같은 크기로 캡처 |
| CI | `.github/workflows/ci.yml` | PR마다 verify |
