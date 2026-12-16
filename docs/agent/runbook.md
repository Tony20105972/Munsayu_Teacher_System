# 실행 절차서 (runbook)

사용자가 짧게 말하면 에이전트가 이 절차를 그대로 따른다. Claude Code 스킬(`/phase`, `/resume`, `/checkpoint`, `/phase-close`)과 Codex 모두 이 문서가 원본이다.

| 사용자가 말하면 | 절 |
|---|---|
| `Phase N`, `Phase N 시작`, `/phase N` | 1 시작 |
| `이어서`, `/resume` | 2 이어서 |
| (한도 경고나 세션 작업 한도가 오면 스스로) `/checkpoint` | 3 체크포인트 |
| (모든 작업이 끝나면 스스로) `/phase-close` | 4 닫기와 보고서 |

## 0. 컨텍스트 아끼기 (항상)
- **읽는 범위:** 이번 작업에 필요한 문서 절만. Phase 상세 설계는 해당 Phase 파일 하나. 다른 Phase 문서, 시안 HTML 전체를 읽지 않는다 (시안은 `pnpm screens -- --mockups` 캡처 또는 `grep`으로 필요한 부분만)
- **명령 출력:** `pnpm verify:fast`는 기본이 간결 모드(성공은 한 줄, 실패는 마지막 80줄). 다른 명령도 `| tail -n 40`으로 줄인다. 파일 전체 `cat` 금지, 필요한 줄만
- **넓은 검색:** 여러 폴더를 훑어야 하면 탐색용 하위 에이전트에게 맡기고 결론만 받는다
- **작업 하나 = 커밋 하나.** 끝날 때마다 상태 파일 갱신. 세션이 끊겨도 다음 세션이 이어받는다
- **세션당 작업 수:** 한 세션에서 작업을 `.claude/budget.json`의 `tasksPerSession`개(기본 3)까지만 끝낸다. `state.mjs done`이 "세션 작업 한도"를 알리면 다음 작업을 시작하지 않고 3절(끝난 이유 "작업 수"). 2~3개마다 새 세션에서 `이어서`
- **한도:** 컨텍스트가 `.claude/budget.json`의 `warnTokens`를 넘으면 지금 작업을 마치고 3절. `stopTokens`를 넘으면 훅이 체크포인트 외 도구를 막는다

## 1. 시작: `Phase N`
1. `node scripts/agent/preflight.mjs N` 실행. 출력(JSON 몇 줄)만 보고 판단한다
   - `ok: false`면 이유를 사용자에게 알리고 멈춘다 (작업 트리 지저분함, 이전 Phase 미완료 등)
   - `stops`(설계의 **멈춤** 항목)가 있고 `docs/runs/phase-N/answers.md`에 답이 없으면: 사용자에게 한 번에 묻는다. 답을 `answers.md`에 적고 진행. 사용자가 없으면(자동 실행) 상태를 `blocked`로 두고 끝낸다
2. 이미 `docs/runs/phase-N/state.md`가 있으면 2절(이어서)로 간다
3. `git switch -c <preflight가 준 branch>` (이미 있으면 switch)
4. `node scripts/agent/state.mjs init N` → 상태 파일 생성 (작업 목록은 설계의 '작업 순서' 표)
5. 2절의 작업 반복으로 들어간다

## 2. 이어서: `이어서`
1. `node scripts/agent/state.mjs show` → 현재 Phase, 다음 작업, '지금 하던 일', 막힌 것 (몇 줄)
2. `status: blocked`면 막힌 이유를 사용자에게 알리고 멈춘다. `done`이면 "Phase N 완료, 보고서 docs/reports/phase-N.md" 한 줄
3. **작업 반복** (다음 미완료 작업부터):
   1. `node scripts/agent/state.mjs start <번호>`
   2. 설계 문서에서 그 작업에 해당하는 절만 읽는다. 계획 3~7줄
   3. 테스트 먼저 → 구현 → `pnpm verify:fast` (실패 3번이면 멈추고 상태에 막힌 것 기록 후 `blocked`)
   4. 화면 작업이면 `/ui-check` (Claude) 또는 `pnpm screens` 캡처 확인
   5. `git add -A && git commit -m "<type>(<모듈>): <작업>"` → `git push -u origin <branch>` (CI가 작은 변화도 모두 기록)
   6. `node scripts/agent/state.mjs done <번호> <커밋 해시>`
   7. 한도 경고가 왔거나 6번이 "세션 작업 한도"를 알렸으면 3절, 아니면 다음 작업
4. 모든 작업이 끝나면 4절

## 3. 체크포인트: `/checkpoint`
1. 진행 중 작업이 끝나지 않았으면: 바뀐 내용이 테스트를 통과하면 커밋, 아니면 `git stash` 하지 말고 **작업 중 커밋**(`wip(<모듈>): ...`) 후 상태에 '지금 하던 일'을 두 줄로
2. `node scripts/agent/state.mjs note "<다음 세션이 알아야 할 것 한두 줄>"`
3. `node scripts/agent/state.mjs session-end "<끝난 이유: 한도 | 작업 수 | 작업 완료 | 막힘>"`
4. 커밋, 푸시하고 사용자에게 한 줄: "체크포인트 저장. 새 세션에서 `이어서`"
5. 세션을 끝낸다 (더 작업하지 않는다)

## 4. 닫기와 보고서: `/phase-close`
1. `pnpm verify` (전체). 실패하면 고치고, 3번 넘게 실패하면 `blocked`
2. 설계의 완료 기준을 하나씩 확인하고 증거(테스트 이름, 명령 결과 한 줄, 캡처 경로)를 모은다
3. 해당 점검 에이전트 실행 (scope, pii, copy, spec). 지적은 고치거나 고치지 않는 이유를 적는다
4. `node scripts/agent/phase-report.mjs N` → `docs/reports/phase-N.facts.md` (커밋, 바뀐 파일, 테스트 수, 마이그레이션, 세션 기록을 스크립트가 모음)
5. `docs/agent/report-template.md` 양식으로 `docs/reports/phase-N.md` 작성 (사실은 facts 파일에서 옮기고, 판단과 남은 문제만 직접 씀)
6. `docs/progress.md` 갱신 (현재 Phase를 N+1로), `node scripts/agent/state.mjs finish`
7. 커밋, 푸시 → `gh pr create --base main --title "Phase N: <이름>" --body-file docs/reports/phase-N.md` (gh가 없으면 PR 주소만 안내)
8. CI 기다리기: `gh pr checks <번호> --watch`. 실패하면 고쳐서 푸시하고 다시 기다린다 (3번 넘으면 `blocked`)
9. **병합 확인 (한 번):** 사용자에게 보고서 요약 3줄, PR 주소, CI 결과, 변경 감시의 주의 사항을 보이고 "main에 병합할까요?"를 묻는다
   - 승인 → `gh pr merge <번호> --merge --delete-branch` → `git switch main && git pull --ff-only` → 진행표에 병합 커밋 한 줄
   - 보류, 수정 요청 → 고친 뒤 8번부터
   - CI가 실패한 PR은 묻지도 병합하지도 않는다. `--admin`(검사 건너뛰기) 금지
   - 자동 실행(`loop.sh`)에서는 묻지 못하므로 병합하지 않고 PR까지만. 다음 대화형 세션의 `이어서` 또는 `병합`에서 9번부터

## 5. 자동 실행 (사람 없이 여러 세션 이어 달리기)
`scripts/agent/loop.sh N`이 새 세션을 띄워 `이어서`를 반복한다. 세션마다 컨텍스트가 새로 시작된다.
- 상태가 `done` 또는 `blocked`가 되거나 최대 반복(기본 8)에 닿으면 멈춤
- 병합은 하지 않는다 (`HARNESS_HEADLESS=1`이면 보호 훅이 `gh pr merge`를 막는다). 끝나면 대화형 세션에서 `병합`
- 멈춤 항목 질문은 자동 실행에서는 `blocked`가 된다. 답을 `answers.md`에 적고 다시 실행
