# 점검 (QA)

배포된 미리보기에서 **실제 사용 흐름을 시나리오로 리허설**하고, 도중에 안 되는 곳을 작게 고쳐 다시 돌리는 곳이다. 설계는 `docs/plan/phases/phase-5.5-qa.md` 3절. 이후 Phase가 기능을 더하면 시나리오를 늘리거나 단계를 더한다.

| 파일 | 내용 | 고치는 법 |
|---|---|---|
| `docs/qa/checklist.md` | 시나리오 S01~S05와 사람 확인 H01~H04, 각 시나리오가 덮는 옛 항목 | `node scripts/agent/qa.mjs` (`show`, `sync`, `pass`, `fail`, `hold`, `add`) |
| `docs/qa/bugs.md` | 찾은 버그, 원인, 수정 커밋, 재발 방지 테스트 (레거시 시기 BUG-001~006 포함) | `qa.mjs fail`이 만들고 `qa.mjs fixed`가 닫음. 재현, 원인 줄은 직접 |
| `docs/qa/legacy/` | 2026-12-18 이전의 관점별 55개 목록과 결과 (보관만) | 고치지 않음, `qa.mjs`가 읽지 않음 |

규칙
- 시나리오 테스트 제목은 항목 ID로 시작한다 (`QA-S02 …`). `qa.mjs sync`가 Playwright 결과에서 찾아 기록한다
- 미리보기에서 **서로 다른 실행 두 번 연속** 통과해야 통과다. 통과했던 시나리오가 다시 깨지면 남음으로 돌아간다
- sync는 미리보기가 지금 앱 코드를 반영한 뒤(`wait-deploy`) 돈 결과만 받는다
- 버그는 재발 방지 테스트가 있어야 닫힌다 (`qa.mjs fixed`가 강제). 열린 버그가 있는 항목은 통과로 표시할 수 없다
- 공개 저장소다. 학생 이름, 전화번호, 메모 원문, 운영 토큰을 적지 않는다 (`qa.mjs`가 실제처럼 보이는 번호를 거부)
- 결과물 묶음(엑셀, 리포트 캡처, 문자 문구)은 `artifacts/qa-rehearsal/`에 남고 저장소에는 넣지 않는다

도구 (2026-12-18 추가, 세션 낭비와 반복 막힘을 줄이려고)
| 명령 | 언제 | 하는 일 |
|---|---|---|
| `pnpm qa:doctor` | 세션 시작마다 (`loop.sh`가 자동) | 비밀값, 운영 차단, 미리보기 버전, 점검 DB와 데이터, 점검 계정 진단. 0 정상, 2 에이전트 일, 1 사람 일 |
| `node scripts/agent/qa.mjs brief` | 세션 시작마다 | 지금 작업, 시나리오 현황, 직전 sync, 직전 진단, 보류를 한 화면에 |
| `pnpm qa:snap <경로> [계정]` | 시나리오 쓰기 전 | 화면의 버튼, 입력칸, 제목의 역할과 이름 (`test-results/snap/`) |
| `tests/qa/helpers/measure.ts` | 시나리오 안 | `timed`, `measure`: 이동 시간, 가로 넘침, 캡처 (S05) |
| `tests/qa/helpers/rehearsal.ts` | 시나리오 안 | `uniq`: 실행마다 다른 이름, `saveArtifact`: 결과물 묶음 |
| `node scripts/agent/qa.mjs measure` | S05 확인 | 느린 화면, 넘치는 화면만 요약 |

