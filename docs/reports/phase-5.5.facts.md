# Phase 5.5 사실 모음 (자동 생성, 2026-12-19)

- 설계: docs/plan/phases/phase-5.5-qa.md
- 브랜치: phase-5.5/qa | 기준: origin/main | 시작: 2026-12-17 10:14
- 커밋 104개, 바뀐 파일 84개

## 커밋
- 3b81818 test(qa): QA-S02 [3/8] 첨삭본/판서 버튼 선택자에 exact:true
- 61b1084 chore(phase-5.5): 체크포인트
- c8d2ce5 chore(phase-5.5): BUG-013 고침 기록, 세션24 진행 기록 갱신
- 480b0f1 fix(config): 개발 서버 로그에 서버 액션 인자(메모 원문) 안 찍게 끔
- cbec9f1 chore(phase-5.5): QA-S02/S03 재현 조사 기록
- e236eb7 test(qa): QA-S03 [4/7] 재시도 시 이미 승인된 학생이면 먼저 승인 취소
- d17dcee test(qa): QA-S02 [2/8] 과제 추가 확인을 개수 증가로 바꿈
- dc436cf chore(phase-5.5): 체크포인트
- a44e77e chore(phase-5.5): 세션 23 진행 기록 갱신
- fe56df6 test(qa): QA-S04 시나리오 e2e 2회 연속 통과로 닫음, QA-S02/S03 재실패 보류
- abb6b7f fix(db): max 1 되돌림 - 잠금을 기다리는 쿼리 하나가 인스턴스 전체를 막음
- dd87d2d chore(phase-5.5): 세션 23 진행 기록
- bcaa9c8 test(qa): QA-S04 [2/7] 강사2 교차 반 접근 404 확인 (상태 코드 대신 화면으로)
- 6f5a3fe test(qa): QA-S04 [1/7] 강사 자기 반 주차 만들기 + qa-teacher-toggle 계정 추가
- 4c6d979 fix(db): 서버리스 DB 연결 한도와 함수 실행 시간 30초
- 936a7bd chore(phase-5.5): 체크포인트
- a37b794 feat(qa): QA-S04용 두 번째 지점 지점장, 비활성 계정 점검 데이터 추가
- b6e98f4 test(qa): QA-S02, QA-S03 시나리오 e2e 2회 연속 통과로 닫음
- 69fdb71 fix(qa): QA-S03 [4/7] 강점/보완점/코멘트 autosave도 재시도 시 안 나가던 것 고침
- 79ca474 docs(qa): BUG-010/QA-S03 [1/7] 고침 기록, 세션 22 상태 반영
- 67ba4ff fix(qa): BUG-010 QA-S02 [4/8] 보완점 자동저장 타임아웃 고침, qa:seed FK 순서 버그 고침
- ed0a9c1 fix(qa): QA-S03 [1/7] autosave()가 기다리는 POST가 안 나가는 원인 고침
- 4c186ae docs(progress): CI와 Vercel 실패 표시 원인 기록
- 25067c7 ci: Vercel 빌드 건너뛰기가 오래된 SHA에서 실패하던 것, 취소된 CI를 실패로 찍던 것 고침
- 0d29e34 chore(phase-5.5): 체크포인트
- ba979e2 test(qa): QA-S03 [1/7] 보류 - 미리보기에서만 첫 메모 autosave POST가 안 잡힘
- 7fbb3c3 test(qa): QA-S03 [6/7],[7/7] 고침 - getByText 중복 매치와 동명이인 때문에 0행 업데이트
- 45a1221 test(qa): QA-S02 [4/8] 보류 - BUG-010에 BUG-012와 같은 waitForURL 고침 적용, 그래도 60초 초과
- bf2366a chore(phase-5.5): 체크포인트
- d56fce1 fix(qa): QA-S03 [4/7] BUG-012 고침 - waitForURL이 느슨해 학생 전환 전에 이전 학생에 입력하던 문제
- 1a4eef2 chore(phase-5.5): 체크포인트
- 40596b4 test(qa): QA-S03 [4/7] 보류 - 학생 전환 뒤 autosave POST가 안 나감(BUG-012)
- eaa3c4f test(qa): QA-S03 [3/7] 재개 - 사진 업로드 성공 문구 타임아웃 늘리고 동명이인 확인을 class_id로 바꿈
- 9abef79 chore(phase-5.5): 체크포인트
- af96176 test(qa): QA-S03 [3/7] 보류 - 사진 업로드 성공 문구 미표시(4번 연속 실패)
- b4f678b test(qa): QA-S03 [1/7] 강사 기록 - 달 경계 주, 동명이인 메모, 결석 처리
- e9f935c chore(phase-5.5): 체크포인트
- 505a20d chore(qa): BUG-011 기록(링크 취소 UI 없음), QA-S03 준비 조사
- 4f3311d chore(qa): QA-S02 [4/8] 다시 보류, BUG-010 진단 갱신
- 9087f58 chore(qa): saveFeedbackAction에 runWithTiming 심기 (BUG-010 진단용)
- 8710d83 chore(phase-5.5): 체크포인트
- 5482d35 chore(qa): QA-S02 보류(BUG-010 남은 증상), 5분 규칙에 따라 다음 세션으로 넘김
- 302ca69 fix(qa): 측정 헬퍼 네비게이션 경쟁과 SMS 미리보기 읽기 타이밍 고침
- 9e5f838 chore(phase-5.5): 체크포인트
- efd15d2 chore(qa): BUG-008, BUG-009 고침으로 기록
- c998b02 fix(qa): BUG-008 점검 시드 등록일 고침, BUG-009 사진 화면 select 라벨 연결
- bfbd2c7 chore(phase-5.5): 체크포인트
- 1ea723a qa(S02): 1단계에서 학생 카드가 안 뜨는 앱 결함 발견 (BUG-008)
- 20fd4f0 test(qa): QA-S02 1단계 버그 2개 고치고 보류 (BUG 아님, 테스트 문제)
- 5978b37 chore(phase-5.5): 체크포인트
- 1dec81f test(qa): QA-S02 시나리오 뼈대 작성 (수업기록~열람확인 8단계)
- 33755b4 chore(phase-5.5): 체크포인트
- b6bda0a feat(qa): S02 사전 준비 - 사진 픽스처, 메모/피드백 입력칸 label 연결
- 0243a78 chore(phase-5.5): 작업 3 완료 (QA-S01 통과)
- e6e3a0a chore(qa): QA-S01 통과 기록 (2회 연속, 배포 c794f78)
- c794f78 test(qa): QA-S01 7단계 role=alert 이름 선택자 고침
- 0c9f3d4 test(qa): QA-S01 5단계 저장 완료를 기다리게 고침
- aae615b test(qa): BUG-007 재발 방지 테스트 추가, 고침 기록
- b37611a test(qa): S01 단계 테스트 타입 오류 고침 (noUncheckedIndexedAccess)
- aee35eb harness(qa): 5분 루프 (단계 테스트, qa:try, 기록 강제)
- f25973d chore(phase-5.5): 체크포인트
- ad0d931 chore(phase-5.5): 체크포인트
- 6064a31 fix(auth): verifyOtp 실패 시 이전 세션으로 조용히 넘어가는 문제 고침 (BUG-S01-001)
- 5fa700e chore(phase-5.5): 체크포인트
- e376a40 test(qa): QA-S01 새 학기 시작 시나리오 작성
- 046ebf0 harness(qa): 점검 병목 제거 도구와 스킬 세트
- 8b4d95e chore(qa): 점검을 시나리오 리허설로 바꾸고 관점별 55개는 레거시로 보관
- 6c08fa8 chore(qa): 세션 비효율 줄이기 - 같은 대화 재시작 차단, 앱 코드 기준 배포 대기, 실패 화면, 맥 재현
- f44a382 chore(phase-5.5): 체크포인트
- 2f91b05 test(qa): BUG-004 닫음(테스트 선택자 문제였음), QA-A01 통과 기록
- 3c89041 fix(qa): BUG-004 진짜 원인 고치기 - 지점 이름 중복 오류가 SQL 원문을 그대로 보여줌
- 66865d5 revert(qa): admin error.tsx 되돌림 (BUG-004 원인 아님, 실험 끝)
- 57da016 chore(qa): BUG-004 원인 확인용 admin error.tsx 임시 비활성 (세션 종료 전 되돌림)
- 4bf8dcd chore(phase-5.5): 체크포인트
- 91b97f3 chore(qa): BUG-004 원인 확인용 임시 로그 되돌림, 조사 결과 기록
- 939e5ea chore(qa): BUG-004 원인 확인용 임시 로그 3건 (세션 종료 전 되돌림)
- b09f8ae test(qa): QA-A13 재발 방지 테스트 작성, BUG-005 닫음
- d5df2ea chore(phase-5.5): 체크포인트
- 7d0ce41 fix(teacher): 주차 선택 상자가 review/send 화면에서도 /t/record로 튕기던 문제 고침 (BUG-005)
- 7568545 chore(qa): BUG-004 원인 확인용 미들웨어 임시 로그 추가
- b91a393 chore(qa): BUG-004 원인 확인용 임시 로그 (세션 종료 전 배포)
- 0da4a78 test(qa): QA-A01 테스트 제목을 항목 ID로 시작 (qa.mjs sync 연결)
- 40923b5 chore(qa): 점검 루프를 관점 단위 일괄 실행과 수정, 병렬 실행, 자동 기록으로
- 7f55f19 chore(phase-5.5): 체크포인트
- abf4045 test(qa): QA-A01 재현 테스트 작성, 지점 만들기 조용한 실패 기록 (BUG-004)
- bdb165d fix(qa): QA_BASE_URL 안전장치가 새 커스텀 브랜치 별칭을 운영 주소로 오판하던 문제 고침
- e39c5a2 chore(phase-5.5): 체크포인트
- 3e666cb chore(qa): QA-E07 통과 기록, 관점 E 닫음, 배포 별칭 문제로 막힘 기록
- 4dd59be chore(qa): BUG-003 고침 기록
- ae49d2a fix(db): 점검 DB에 빠진 마이그레이션 0005, 0006 적용 (BUG-003)
- 884d345 test(qa): QA-E06 통과 기록 (사진 서명 URL, 비공개 버킷, 만료 확인)
- 4fe6e4d chore(phase-5.5): 체크포인트
- ce91775 test(qa): 로그인 메일 리다이렉트 주소 확인 (QA-E05 통과)
- cc43e93 test(qa): 학부모 링크가 실제 주소인지 확인 (QA-E04 통과)
- 809a54f chore(phase-5.5): 체크포인트
- aef8221 fix(deploy): 함수 실행 지역 설정 파일 고정 (BUG-002)
- 9e318ff chore(phase-5.5): 체크포인트
- 0225c22 chore(qa): BUG-001 닫음, QA-E01·QA-E02 통과 기록
- 08a6705 fix(export): 클래스데이 엑셀 양식 파일 배포 묶음 누락 고침 (BUG-001)
- 3f23445 fix(qa): 점검 로그인 재시도로 짧은 간격 재호출 간헐 실패 고침
- dea873b chore(phase-5.5): 체크포인트
- 57af5db feat(qa): Phase 5.5 작업 1 준비 (버전 라우트, 배포 대기, token_hash 콜백, 점검 데이터, Playwright qa 설정)
- 7dd527d chore(phase-5.5): 실행 시작
- da57497 docs(qa): Phase 5.5 미리보기 준비 완료 답 기록

## 바뀐 파일 (폴더별)
| 폴더 | 파일 수 |
|---|---|
| .claude/budget.json | 1 |
| .claude/hooks | 3 |
| .claude/skills | 5 |
| .env.example | 1 |
| .github/workflows | 1 |
| AGENTS.md | 1 |
| CLAUDE.md | 1 |
| docs/agent | 1 |
| docs/plan | 4 |
| docs/progress.md | 1 |
| docs/qa | 5 |
| docs/runs | 3 |
| fixtures/qa | 7 |
| next-env.d.ts | 1 |
| next.config.ts | 1 |
| package.json | 1 |
| playwright.qa.config.ts | 1 |
| scripts/agent | 6 |
| scripts/ci | 3 |
| scripts/qa | 8 |
| src/app | 8 |
| src/components | 4 |
| src/server | 4 |
| tests/qa | 12 |
| vercel.json | 1 |

## 마이그레이션
- 없음

## 마지막 verify
- artifacts/verify.json 없음 (pnpm verify 먼저)

## 완료 기준 (설계 문서에서, 결과는 에이전트가 채움)
- `docs/qa/checklist.md`의 QA-S01~S05가 미리보기에서 두 번 연속 통과 (보류한 단계는 `answers.md`에 사용자 답이 있는 것만)
- S05 측정: 가로 스크롤과 글자 넘침 0, 화면 이동 서버 처리 1초 이하, 서버 로그에 개인정보 0
- 높음 등급 열린 버그 0, 고친 버그마다 재발 방지 테스트가 있음 (`docs/qa/bugs.md`)
- 미리보기에서 `pnpm qa:e2e`(시나리오 전체) 통과, 로컬 `pnpm verify` 통과
- 결과물 묶음을 사용자가 확인함(QA-H01). 나머지 H 항목은 사용자 결과가 기록됐거나 보고서에 '미확인'으로 적힘
- DB를 비웠고 그 결과(남은 행 수)가 보고서에 있음
- 보고서 `docs/reports/phase-5.5.md`에 시나리오별 실행 횟수와 통과, 버그 수(등급별), 보류와 질문, 사람이 할 일(메일 양식 등)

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
| 8 | 2026-12-18 02:53 | 2026-12-18 03:13 | 한도 | BUG-005, sync 1 | 3 | 235k |
| 9 | 2026-12-18 03:19 | 2026-12-18 03:39 | 한도 | sync 1 | 4 | 202k |
| 10 | 2026-12-18 04:15 | 2026-12-18 04:31 | 한도 |  | 1 | 87k→209k |
| 11 | 2026-12-18 04:51 | 2026-12-18 05:15 | 한도 |  | 1 | 31k→220k |
| 12 | 2026-12-18 05:40 | 2026-12-18 06:07 | 한도 | BUG-007, try QA-S01 [5/ 통과, try QA-S01 [7/ 통과, sync 1, sync 1, 3 | 6 | 30k→211k |
| 13 | 2026-12-18 06:09 | 2026-12-18 06:22 | 한도 |  | 1 | 32k→228k |
| 14 | 2026-12-18 06:24 | 2026-12-18 06:40 | 한도 | QA-S02, QA-S02 | 2 | 31k→212k |
| 15 | 2026-12-18 06:42 | 2026-12-18 07:01 | 한도 | try QA-S02 [1/ 통과, QA-S02, QA-S02, BUG-008, BUG-009 | 2 | 31k→240k |
| 16 | 2026-12-18 07:04 | 2026-12-18 07:18 | 한도 | try QA-S02 [3/ 통과, QA-S02 | 2 | 31k→205k |
| 17 | 2026-12-18 07:21 | 2026-12-18 07:35 | 한도 | QA-S02, QA-S03 | 3 | 31k→207k |
| 18 | 2026-12-18 07:42 | 2026-12-18 07:57 | 한도 | QA-S03 | 2 | 31k→211k |
| 19 | 2026-12-18 07:58 | 2026-12-18 08:16 | 한도 | QA-S03, QA-S03 | 2 | 31k→225k |
| 20 | 2026-12-18 08:18 | 2026-12-18 08:40 | 한도 | try QA-S03 [1/7 통과, try QA-S03 [1/7 통과, try QA-S03 [4/7 통과 | 1 | 31k→221k |
| 21 | 2026-12-18 08:46 | 2026-12-18 09:02 | 한도 | QA-S02, try QA-S03 [6/ 통과, try QA-S03 [7/ 통과, QA-S03 | 3 | 31k→204k |
| 22 | 2026-12-18 11:42 | 2026-12-19 01:43 | 한도 | QA-S03, try QA-S02 [4/ 통과, try QA-S02 [4/ 통과, try QA-S03 [1/ 통과, BUG-010, try QA-S03 [3/ 통과, try QA-S03 [1/ 통과, try QA-S03 [4/ 통과, sync 2, sync 2, 4, 5, QA-S04 준비: 두 번째 지점(점검 지점2, 학생 0명, qa-manager2) + 비활성 계정(qa-teacher-inactive) fixture 추가, setup.spec.ts에서 비활성 계정 제외 — 커밋 a37b794, 푸시 완료. B01~B07/F06 범위 확인(docs/qa/legacy/checklist-55.md 40~46줄): B04는 backlog로 이미 넘어가 이번 Phase에서 안 씀. B06(로그인 거부+이미 연 화면도 다음 요청에서 끊김)과 B07(모르는 이메일)은 같은 메시지 '로그인할 수 없는 계정입니다. 관리자에게 문의해 주세요'(src/app/login/page.tsx:19-23, error=inactive 쿼리)로 합쳐져 있어 한 번에 확인 가능. B06의 '이미 연 화면 끊김'은 getCurrentStaff(src/server/auth/session.ts:42)가 매 요청마다 DB에서 active를 새로 읽어 이미 구현돼 있음(세션 캐시 아님) — e2e로 확인하려면 로그인 상태인 계정을 테스트 중 DB로 active=false로 바꿔야 하는데, qa-teacher2/qa-empty는 S02/S03/setup이 같은 실행에서 동시에 쓰므로(fullyParallel: true, workers 4) 그 계정을 직접 비활성화하면 다른 시나리오가 깨짐 → 이 전용 테스트에만 쓰는 8번째 계정(가칭 qa-teacher-toggle)을 새로 추가해야 함(아직 fixture에 없음, 다음 세션에서). S04는 S02가 만든 weekId/studentId/shareLink에 기대지 말 것: fullyParallel+workers 4라 파일 간 실행 순서가 보장되지 않아 scenarioState('S02',...).need()가 레이스로 건너뛸 수 있음 — S03처럼 S04도 자기 몫의 최소 데이터(수업 기록 1건, 피드백 승인 1건, 공유 링크 1건)를 직접 만들 것. 다음 세션: (1) accounts.ts에 qa-teacher-toggle 추가 + qa:seed 확인, (2) tests/qa/S04-other-eyes.spec.ts 새로 작성(B01 비로그인→/login, B02 강사→/admin 404, B03 강사2→강사1 반 학생상세/주차/피드백/사진/내보내기 404, B05 지점장 교차 지점 차단, B06+B07 로그인 거부 메시지+세션 중 비활성화, F06 오류화면에 다른반 정보 노출 없음), (3) qa:try로 한 단계씩 | 8 | 84k→206k |
| 23 | 2026-12-19 01:49 | 2026-12-19 02:26 | 한도 | try QA-S04 [2/ 통과, sync 1, sync 1, QA-S02, QA-S03 | 7 | 31k→219k |
| 24 | 2026-12-19 02:40 | 2026-12-19 03:04 | 한도 | QA-S02, QA-S03, QA-S05, BUG-013 | 5 | 31k→236k |
| 25 | 2026-12-19 09:13 |  |  |  |  |  |

## 멈춤 항목 답
# Phase 5.5 멈춤 항목 답

## 미리보기 준비 완료 (2026-12-17)

사람이 준비를 끝냈다.

- Vercel 프로젝트 `munsayu-teacher-system-6g8o`의 Preview 환경에 Supabase 변수 3개(운영과 같은 값)와, 미리보기 전용 `APP_URL`/`REPORT_BASE_URL`을 넣었다
- Supabase Redirect URLs에 `https://*-kims-projects-15b8f64b.vercel.app/**` 등록
- 미리보기 보호(Vercel Authentication)는 꺼져 있어 자동화 우회 비밀값이 없다. `VERCEL_AUTOMATION_BYPASS_SECRET`이 비어 있으면 점검 스크립트와 Playwright 설정은 우회 머리글을 보내지 않는다
- 저장소 루트의 `.env.qa.local`(커밋되지 않음)에 `QA_BASE_URL`, `QA_DATABASE_URL`, `QA_SUPABASE_URL`, `QA_SUPABASE_SERVICE_ROLE_KEY`, `QA_PROJECT_REF`를 넣었다. 이 파일은 열거나 출력하지 않는다 — 스크립트와 Playwright 설정에서만 dotenv로 읽는다
- 미리보기 고정 주소(`QA_BASE_URL`과 같음): `https://munsayu-teacher-system-6g8o-git-p-8468fb-kims-projects-15b8f64b.vercel.app` (브랜치 이름이 길어 Vercel이 `git-p-8468fb`로 줄인 주소)
- 브랜치 `phase-5.5/qa`는 원격에 이미 있음 (main `317b9d1`과 같음). 새로 만들지 않고 fetch 후 전환해서 쓴다
- DB는 운영과 같은 Supabase 프로젝트를 쓴다 (운영 시작 전, 실제 학생 데이터 없음). 설계 문서 1절의 안전장치와 작업 9의 DB 비우기 절차를 그대로 지킨다
- Vercel에 같은 저장소로 연결된 중복 프로젝트(`munsayu-teacher-system`)가 있다. 그 프로젝트의 배포 실패는 무시하고, 확인 대상은 `6g8o`만이다
