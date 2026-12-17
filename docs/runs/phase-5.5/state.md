---
phase: 5.5
status: blocked
branch: phase-5.5/qa
doc: docs/plan/phases/phase-5.5-qa.md
session: 5
started: 2026-12-17 10:14
updated: 2026-12-17 13:07
sessionHead: 4fe6e4d9707925e3ea1af1ee398dab7cc3d16afb
---
# Phase 5.5 실행 상태

## 작업
- [x] 1. 준비: 버전 라우트, 배포 대기, token_hash 콜백, 점검 데이터, Playwright qa 설정 (2절) | 확인: 미리보기에서 점검 계정 5개가 로그인되는 `tests/qa/setup.spec.ts` | 커밋: 57af5db
- [x] 2. 관점 E 배포 환경 | 확인: `qa.mjs show E` 끝 | 커밋: 4dd59be
- [ ] 3. 관점 A 전체 흐름 | 확인: `qa.mjs show A` 끝
- [ ] 4. 관점 B 권한 | 확인: `qa.mjs show B` 끝
- [ ] 5. 관점 D 데이터 경계 | 확인: `qa.mjs show D` 끝
- [ ] 6. 관점 F 개인정보 | 확인: `qa.mjs show F` 끝
- [ ] 7. 관점 C 화면 | 확인: `qa.mjs show C` 끝
- [ ] 8. 관점 G 속도 | 확인: `qa.mjs show G` 끝
- [ ] 9. 마무리: 사람 확인(H) 목록을 사용자에게 보내고 결과 기록, 점검 에이전트 4개, 회귀 e2e를 CI용 로컬 사양에도 반영, DB 비우기(아래) | 확인: `/phase-close`

## 지금 하던 일
- QA-E06, QA-E07 통과로 관점 E 끝. 이번 세션 중 Vercel의 두 프로젝트가 하나로 합쳐지며(실제 프로젝트가 munsayu-teacher-system-6g8o에서 munsayu-teacher-system으로 이름만 바뀜, ID는 같음) 새 배포에 git 브랜치 별칭이 안 붙는 문제 발견 — QA_BASE_URL이 aef8221에 멈춰 있음. 다음 세션: 사람이 Vercel 대시보드에서 브랜치 별칭 설정을 확인하고 .env.qa.local의 QA_BASE_URL을 새 주소로 맞춰야 관점 A/B/D/F/C/G(미리보기 필요)를 시작할 수 있음. 자세한 내용은 state.md '막힌 것' 참고

## 막힌 것
- QA_BASE_URL(미리보기 주소)이 더는 최신 배포를 따라가지 않는다. Vercel에 중복 프로젝트가 있었는데(memory: vercel_project_identity.md, 이제 틀림) 세션 도중 하나로 합쳐졌다 — 지금은 `munsayu-teacher-system`(prj_P1opFtJHGxHAfoOm4vPX4gwPJ6JS) 프로젝트 하나뿐이고, 옛 `-6g8o` 프로젝트의 도메인(`munsayu-teacher-system-6g8o.vercel.app` 등)이 이 프로젝트로 넘어와 있다. 그런데 합쳐진 뒤 새 배포(cc43e93부터 4dd59be까지 6개, 모두 READY)에는 git 브랜치 별칭(`-git-phase-5-5-qa-...`)이 하나도 안 붙는다(`list_deployment_aliases` 결과 빈 배열) — 브랜치 별칭 자동 지정이 합치는 과정에서 풀린 것으로 보인다. QA_BASE_URL은 그 별칭 주소를 가리키고 있어 aef8221(옛 프로젝트의 마지막 배포)에 멈춰 있다 (`scripts/qa/wait-deploy.mjs`가 10분 넘게 대기해도 못 따라잡음)
  - 확인 필요: Vercel 대시보드에서 `munsayu-teacher-system` 프로젝트 → Settings → Git에서 브랜치 미리보기 별칭이 꺼져 있는지, 켜져 있다면 왜 새 배포에 안 붙는지
  - 그다음: `.env.qa.local`의 `QA_BASE_URL`을 새 별칭 주소로 맞추기 (에이전트는 `.env*`를 못 연다 — 사람이 하거나, 사람이 맞다고 확인한 값을 에이전트가 안내만)
  - QA-E06, E07은 이 문제와 무관하게 통과 처리함(E06은 그 전에 살아있던 미리보기로, E07은 DB 직접 조회로 확인). 남은 관점(A, B, D, F, C, G)은 대부분 미리보기 화면이 필요해 이 주소가 고쳐질 때까지 막힌다

## 세션 기록
| 세션 | 시작 | 끝 | 끝난 이유 | 완료한 작업 | 커밋 | 끝 토큰 |
|---|---|---|---|---|---|---|
| 1 | 2026-12-17 10:14 | 2026-12-17 10:26 | 한도 | 1 | 2 | 215k |
| 2 | 2026-12-17 10:27 | 2026-12-17 10:57 | 한도 | QA-E01, QA-E02, BUG-001, QA-E02 | 3 | 203k |
| 3 | 2026-12-17 11:01 | 2026-12-17 11:16 | 한도 | QA-E03, BUG-002, QA-E03 | 1 | 206k |
| 4 | 2026-12-17 11:16 | 2026-12-17 11:32 | 한도 | QA-E04, QA-E05 | 2 | 222k |
| 5 | 2026-12-17 11:39 | 2026-12-17 13:07 | 막힘 | QA-E06, QA-E07, BUG-003, QA-E07, 2 | 4 | 224k |
