---
phase: 5.5
status: running
branch: phase-5.5/qa
doc: docs/plan/phases/phase-5.5-qa.md
session: 8
started: 2026-12-17 10:14
updated: 2026-12-18 03:05
sessionHead: d5df2ea2bbd99dad5be597818f9ed80d245c5de6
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
- 관점 A: QA-A13(주차 선택 상자가 review/send에서 record로 튕김) 발견→BUG-005로 기록→ClassWeekBar 고침, 커밋 7d0ce41로 푸시됨(테스트는 아직 없음, 다음 세션에서 tests/qa/A.spec.ts에 재현/회귀 테스트 추가 후 qa.mjs fixed 호출 필요). BUG-004(QA-A01, 지점 만들기 조용히 실패)는 진단 로그 2건을 배포해(b91a393, 7568545, 둘 다 되돌림) 범위를 좁힘: 미들웨어 인증(getUser)은 POST에서도 정상(hasUser:true)인데 그 다음 createBranchAction/requireRole이 전혀 실행되지 않고 Next 서버 액션이 바로 /login으로 액션-리다이렉트됨 — 앱 코드(지점 로직, errorMessage)의 문제가 아니라 Next 16.5.1 서버 액션 디스패치 쪽으로 보임. 다음 세션: docs/qa/bugs.md BUG-004의 '다음 세션 확인 순서' 3가지(createBranchAction 첫 줄 로그, inviteStaff 등 다른 admin 액션도 같은 현상인지, 미들웨어 쿠키 재작성 2단계 건너뛰어보기)부터. A02~A12는 아직 테스트 없음.

## 막힌 것
- 없음

## 세션 기록
| 세션 | 시작 | 끝 | 끝난 이유 | 완료한 작업 | 커밋 | 끝 토큰 |
|---|---|---|---|---|---|---|
| 1 | 2026-12-17 10:14 | 2026-12-17 10:26 | 한도 | 1 | 2 | 215k |
| 2 | 2026-12-17 10:27 | 2026-12-17 10:57 | 한도 | QA-E01, QA-E02, BUG-001, QA-E02 | 3 | 203k |
| 3 | 2026-12-17 11:01 | 2026-12-17 11:16 | 한도 | QA-E03, BUG-002, QA-E03 | 1 | 206k |
| 4 | 2026-12-17 11:16 | 2026-12-17 11:32 | 한도 | QA-E04, QA-E05 | 2 | 222k |
| 5 | 2026-12-17 11:39 | 2026-12-17 13:07 | 막힘 | QA-E06, QA-E07, BUG-003, QA-E07, 2 | 4 | 224k |
| 6 | 2026-12-18 02:22 | 2026-12-18 02:23 | 한도 | QA-A01 | 1 | 220k |
| 7 | 2026-12-18 02:26 | 2026-12-18 02:51 | 한도 | QA-A13, QA-A13 | 3 | 254k |
| 8 | 2026-12-18 02:53 |  |  | BUG-005, sync 1 |  |  |
