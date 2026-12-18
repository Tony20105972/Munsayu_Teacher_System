# 실행 절차서 (runbook)

사용자가 짧게 말하면 에이전트가 이 절차를 그대로 따른다. Claude Code 스킬(`/phase`, `/resume`, `/checkpoint`, `/phase-close`)과 Codex 모두 이 문서가 원본이다.

| 사용자가 말하면 | 절 |
|---|---|
| `Phase N`, `Phase N 시작`, `/phase N` | 1 시작 |
| `이어서`, `/resume` | 2 이어서 |
| (마무리 구간 경고가 오면 스스로) `/checkpoint` | 3 체크포인트 |
| (모든 작업이 끝나면 스스로) `/phase-close` | 4 닫기와 보고서 |
| 점검 Phase(5.5 등)의 작업, `/qa` | 6 점검 루프 |

## 0. 세션 한도와 컨텍스트 아끼기 (항상)
정책과 이유는 ADR 0014 (`docs/decisions/0014-session-budget.md`). 숫자는 `.claude/budget.json`.

| 구간 | 기준 (지금 값) | 할 일 |
|---|---|---|
| 작업 | 마무리 기준 아래 | 작업 반복. 세션당 작업 수 제한은 없다 |
| 마무리 | `warnTokens` 200k (창의 50%를 넘지 않음) | 지금 작업만 끝내고 커밋 → 3절. 새 작업은 시작하지 않는다 |
| 정지 | `stopTokens` 300k (창의 70%를 넘지 않음) | 훅이 체크포인트 도구 말고는 막는다. 3절만 |
| 진척 감시 | 커밋이나 완료 없이 `stallMinutes` 12분 (빌드, 테스트, CI, 배포 대기 시간 제외) | 훅이 알린다. 알아낸 것을 테스트나 wip 커밋으로 남기고, 작업이 크면 쪼갠다. 막혔으면 note 후 3절 |
| 막힘 | `stallSessions` 3세션 연속 진척 없음 | `state.mjs session-end`가 `blocked`로 바꾼다. 사람이 확인 |

진척은 완료한 작업, 점검 항목 기록(`qa.mjs`), 체크포인트가 아닌 커밋이다. 세션 길이는 시간으로 끊지 않는다 (빌드와 테스트를 기다리는 동안 끊기면 검증 단계가 잘린다).

- **읽는 범위:** 이번 작업에 필요한 문서 절만. Phase 상세 설계는 해당 Phase 파일 하나. 다른 Phase 문서, 시안 HTML 전체를 읽지 않는다 (시안은 `pnpm screens -- --mockups` 캡처 또는 `grep`으로 필요한 부분만). 200줄 넘는 파일은 필요한 줄 범위만
- **이미지:** 캡처는 화면 작업과 실패 증거에만 연다. 한 번에 몇 장만. 같은 화면을 반복해 열지 않는다
- **명령 출력:** `pnpm verify:fast`는 기본이 간결 모드(성공은 한 줄, 실패는 마지막 80줄). 다른 명령도 `| tail -n 40`으로 줄인다. CI 로그, 런타임 로그, HTML 전체를 읽지 않고 필터한다
- **넓은 검색과 점검:** 여러 폴더를 훑거나 점검 에이전트를 돌릴 때는 하위 에이전트에게 맡기고 결론만 받는다 (하위 에이전트의 컨텍스트는 이 세션에 쌓이지 않는다)
- **작업 하나 = 커밋 하나.** 끝날 때마다 상태 파일 갱신. 세션이 끊겨도 다음 세션이 이어받는다
- **세션 기록:** `state.mjs session-end`가 세션마다 커밋 수와 끝 토큰을 남긴다. `node scripts/agent/state.mjs stats`로 길이, 토큰, 끝난 이유를 보고 1주에 한 번 `budget.json`을 맞춘다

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
   7. 마무리 구간 경고가 왔으면 3절, 아니면 다음 작업. 점검 Phase의 관점 작업은 6절 루프로 한다
4. 모든 작업이 끝나면 4절

## 3. 체크포인트: `/checkpoint`
1. 진행 중 작업이 끝나지 않았으면: 바뀐 내용이 테스트를 통과하면 커밋, 아니면 `git stash` 하지 말고 **작업 중 커밋**(`wip(<모듈>): ...`) 후 상태에 '지금 하던 일'을 두 줄로
2. `node scripts/agent/state.mjs note "<다음 세션이 알아야 할 것 한두 줄>"`
3. `node scripts/agent/state.mjs session-end "<끝난 이유: 한도 | 진척 없음 | 작업 완료 | 막힘>"`
4. 커밋, 푸시하고 사용자에게 한 줄: "체크포인트 저장. `/clear` 후 `이어서`" (같은 대화로 이어 가면 쌓인 컨텍스트를 다시 읽어 바로 마무리 구간이 된다. 훅이 같은 대화에서의 재시작을 막는다)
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

## 6. 리허설 루프 (점검 Phase, `/qa`)
점검 Phase의 작업은 **시나리오 단위**다. 시나리오를 단계 테스트로 쓰고, **맥에서 한 단계씩 실험하고 고치는 5분 루프**를 돌고, 미리보기에서 시나리오 전체로 닫는다. 원본은 `docs/plan/phases/phase-5.5-qa.md` 3절. 옛 관점별 목록은 `docs/qa/legacy/`에 보관만 한다.
0. 세션 시작: 50k 넘게 시작했다는 훅 알림이면 `/clear` 부탁 → `pnpm qa:doctor`(0 정상, 2 에이전트 일, 1 사람 일 → `block "환경: …"`) → `qa.mjs brief` 한 번. 문서를 다시 읽지 않는다
1. 쓰기(`/qa-write`): `test.describe.serial` 안에 단계 테스트(`QA-S0N [k/n] …`). 앞 단계 값은 `scenarioState`, 로그인은 `loginAs`, 폼은 `hydrated`, 화면 이름은 `pnpm qa:snap`. 만든 것은 주소나 검색으로 찾아간다. `waitForTimeout` 금지
2. 안쪽 루프(목표 5분): `pnpm qa:try "QA-S0N \[k/"`(맥 개발 서버, 짧은 출력) → 가르기(`/qa-triage`) → 고치기 → 같은 `qa:try` → 통과하면 커밋, 다음 단계. 앱 결함은 먼저 `qa.mjs fail`로 번호를 받고 재발 방지 테스트와 함께 고친 뒤 `qa.mjs fixed`
3. 5분 규칙: `qa:try`가 같은 단계 3번째 실패나 10분을 알리면 `qa.mjs hold`, 그 단계 `test.fixme`, 다음으로
4. 바깥 루프: 모든 단계가 맥에서 통과하면 한 번만 푸시 → wait-deploy → `pnpm qa:e2e -- -g "QA-S0N"` → `qa.mjs sync` (모든 단계가 돈 실행만, 두 번 연속 통과해야 통과)
5. 닫기: `state.mjs done`, 끝낸 시나리오 전체를 한 번 회귀

미리보기 자체가 깨지는 버그만 바로 고친다. 임시 로그 커밋으로 미리보기에서 실험하지 않는다. 세션 여러 개를 동시에 돌리지 않는다. 커밋의 버그 번호는 `docs/qa/bugs.md`에 있어야 한다(doc-check가 CI에서 확인).

막힘 종류: `환경:`(진단 통과 시 `loop.sh`, `/resume`이 자동 해제), `결정:`(남은 시나리오가 모두 보류일 때만), `진척:`(3세션 연속 진척 없음, 자동). 사람 결정 하나, 고치기 힘든 결함 하나는 막힘이 아니라 `hold`.
