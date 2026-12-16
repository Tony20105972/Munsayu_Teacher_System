# Phase 3 사실 모음 (자동 생성, 2026-12-16)

- 설계: docs/plan/phases/phase-3-lessons.md
- 브랜치: phase-3/lessons | 기준: origin/main | 시작: 2026-12-15 09:34
- 커밋 56개, 바뀐 파일 45개

## 커밋
- cacdfd2 fix(e2e): roster 테스트 FK 정리 순서와 담당 강사 저장 대기 추가
- f5db32c chore(phase-3): 체크포인트
- dc6cc1f chore(phase-3): 작업 16 완료 기록, 설계된 작업 모두 끝
- facc096 test(e2e): 수업 기록 390px 출결 입력 e2e 추가
- 8fe29d7 chore(phase-3): 작업 15 완료 기록
- 4e9cb72 feat(home): /t 홈에 이번 주 수업 기록 카드 추가
- 4839bc7 chore(phase-3): 작업 14 완료 기록
- cdee5bc docs(phase-3): 작업 14 서랍 그래프 ui-check 확인 기록
- 230a4af chore(phase-3): 작업 13 완료 기록
- 0235dc3 feat(students): 반과 학생 표에 최근 어휘/과제 완료율 열 추가
- 1d5e450 chore(phase-3): 작업 12 완료 기록
- 67c1403 docs(phase-3): 작업 12 과제 관리 화면 ui-check 확인 기록
- fe2918f feat(homework): 과제 관리 화면 /t/homework
- b054891 chore(phase-3): 작업11 완료 기록
- 3f0f79f chore(lessons): 수업 기록 화면 ui-check 데스크톱 비교 확정, 임시 파일 정리
- b5ca2eb chore(phase-3): 체크포인트
- 2beecc7 chore(phase-3): 하네스 컨텍스트 한도 수정으로 작업11 막힘 해제
- 50270c5 Merge remote-tracking branch 'origin/main' into phase-3/lessons
- 970202f chore(phase-3): 체크포인트
- 38ae81b chore(phase-3): 체크포인트
- a16128f chore(phase-3): 체크포인트
- f6776f9 chore(lessons): 수업 기록 화면 ui-check 모바일 비교 확정, 임시 파일 정리
- 276975b chore(harness): 한도를 실제 컨텍스트 창에 맞춤
- 72bf03f chore(phase-3): 체크포인트
- bcad225 chore(phase-3): 체크포인트
- 1bf3b73 chore(phase-3): 체크포인트
- a34650d chore(phase-3): 체크포인트
- 743c4d3 fix(lessons): 어휘 평가 없는 주차 자동 생성
- a717fa6 chore(phase-3): 체크포인트
- 0677cd1 chore(phase-3): 체크포인트
- 8e3ca5b chore(phase-3): 체크포인트
- 4509c63 chore(phase-3): 체크포인트
- 6b1a446 chore(phase-3): 체크포인트
- ed8d176 chore(phase-3): 작업 9 커밋 해시 기록
- 44064c7 feat(record): 독해·논술 평가 추가 열
- 75b867f chore(phase-3): 체크포인트
- 289f581 feat(lessons): 수업 기록 학생 카드(출결·어휘 점수·과제·관찰 메모) 자동 저장 연결
- 2f52e9e chore(phase-3): 체크포인트
- e0c222d feat(record): /t/record 뼈대와 수업 정보 카드 자동 저장
- bff713e chore(phase-3): 작업 7을 7~10번으로 쪼갬 (사람 확인)
- 3ac9db5 chore(phase-3): 체크포인트
- 9b3a678 chore(phase-3): 작업 6 ui-check 완료 기록
- e0347cc chore(phase-3): 체크포인트
- 9959966 feat(lessons): 강사 셸 상단 반/주차 선택과 자동 저장 상태 표시
- 2108135 chore(phase-3): 체크포인트
- 4c1d1fe feat(assignments): assignments 모듈과 단위 테스트 추가
- 39b3a72 chore(phase-3): 체크포인트
- e03cee2 chore(phase-3): 작업 4 완료 기록
- 05ef4e1 feat(assessments): ensureAssessment, setScore, vocabHistory
- aec76c7 chore(phase-3): 체크포인트
- 70a73ad feat(lessons): listWeeks, ensureWeek, updateWeekInfo, getWeekBoard, saveRecord
- 8a0b03e feat(analytics): 어휘 퍼센트, 과제 완료 집계, 주차 비교 + 주차 라벨·날짜 목록
- d27e9e0 feat(db): lessons 스키마 마이그레이션 적용·되돌리기 확인, 데이터 모델 문서 갱신
- 47dfbc4 chore(phase-3): 체크포인트
- 2b13a7c wip(db): lessons 스키마와 마이그레이션 0002 생성, 적용 확인 전
- 86523b2 chore(phase-3): 실행 시작

## 바뀐 파일 (폴더별)
| 폴더 | 파일 수 |
|---|---|
| docs/progress.md | 1 |
| docs/runs | 3 |
| docs/spec | 1 |
| drizzle/0002_organic_doomsday.sql | 1 |
| drizzle/down | 1 |
| drizzle/meta | 2 |
| src/app | 8 |
| src/components | 13 |
| src/lib | 2 |
| src/server | 11 |
| tests/e2e | 2 |

## 마이그레이션
- drizzle/0002_organic_doomsday.sql (down 있음)

## 마지막 verify
- typecheck: pass
- lint: pass
- test: pass (171 passed)
- test:guards: pass (13 passed | 2 skipped)
- check:copy: pass
- build: pass
- test:e2e: pass (11 passed)

## 완료 기준 (설계 문서에서, 결과는 에이전트가 채움)
- 한 주 수업 기록을 휴대폰 390px에서 끝까지 입력할 수 있고 새로고침해도 남아 있음
- 어휘 성취도와 과제 완료 수가 테이블에서 계산됨 (기록에 숫자를 따로 적지 않음)
- 다른 반 데이터는 쓰기, 읽기 모두 거부됨

## 세션 기록
| 세션 | 시작 | 끝 | 끝난 이유 | 완료한 작업 |
|---|---|---|---|---|
| 1 | 2026-12-15 09:34 | 2026-12-15 11:24 | 막힘 |  |
| 2 | 2026-12-15 11:30 | 2026-12-15 11:49 | 한도 | 1, 2, 3 |
| 3 | 2026-12-15 11:53 | 2026-12-15 11:57 | 한도 | 4 |
| 4 | 2026-12-15 12:01 | 2026-12-15 12:05 | 한도 | 5 |
| 5 | 2026-12-15 12:09 | 2026-12-15 12:15 | 한도 |  |
| 6 | 2026-12-15 12:22 | 2026-12-15 12:28 | 한도 |  |
| 7 | 2026-12-15 12:31 | 2026-12-15 12:35 | 한도 | 7 |
| 8 | 2026-12-15 12:36 | 2026-12-15 12:39 | 한도 | 8 |
| 9 | 2026-12-15 12:39 | 2026-12-15 12:45 | 한도 | 9 |
| 10 | 2026-12-15 12:47 | 2026-12-15 12:52 | 한도 |  |
| 11 | 2026-12-16 01:50 | 2026-12-16 01:54 | 한도 | 10 |
| 12 | 2026-12-16 04:34 | 2026-12-16 04:37 | 한도 |  |
| 13 | 2026-12-16 04:57 | 2026-12-16 04:58 | 한도 |  |
| 14 | 2026-12-16 05:15 | 2026-12-16 05:16 | 한도 | 11 |
| 15 | 2026-12-16 05:22 | 2026-12-16 05:45 | 작업 완료 | 12, 13, 14, 15, 16 |
| 16 | 2026-12-16 05:48 |  |  |  |

## 멈춤 항목 답
# Phase 3 확인 기록

## 작업 7이 두 세션 연속 막힘 (세션 5, 6)

- 질문: 작업 7(수업 기록 화면)을 어떻게 진행할까요?
- 답: 작업 7을 쪼갠다
- 날짜: 2026-12-15

### 쪼갠 작업

- 7a. `/t/record/[weekId]` 페이지 뼈대 + `getWeekBoard` 데이터로 수업 정보 카드(주제, 설명, 함께 나눌 질문, 어휘 만점) 렌더
- 7b. 학생 카드(출결 3택, 어휘 점수, 마감 과제 체크, 관찰 메모) + 자동 저장 연결, 결석 시 안내 문구
- 7c. 독해·논술 '평가 추가' 열
- 7d. `/ui-check` (390px, 시안 비교)

## 작업 10(/ui-check, 옛 작업 7d)이 두 세션 연속 막힘 (세션 10, 11)

- 질문: 작업 10을 쪼개고, 발견한 진짜 버그(어휘 점수 입력칸 전부 안 보임)부터 고칠까요?
- 답: 진행
- 날짜: 2026-12-16

### 쪼갠 작업

- 10. `/ui-check` 모바일(390px) — 완료분 재확인만, 추가 캡처 불필요하면 생략
- 11. `/ui-check` PC(1366px) — mockup_COSMO_강사페이지_시안_desktop.png이 record 탭 아니면 "비교 생략"만 적고 끝
- 12. 반과 학생/서랍 그래프/홈 카드 — 남은 시안 비교 범위

### 버그 수정 (작업 10/11 전에 먼저)

- 원인: `src/server/lessons/queries.ts`의 주차 생성 로직이 강사가 "어휘 시험 만점"을 한 번 고치기 전까지 vocab assessment를 만들지 않음 (사양: phase-3-lessons.md 64,86줄 — 어휘는 주차당 1개, 기본 만점 20, 자동 존재해야 함)
- 조치: `ensureWeek`/`getWeekBoard`에서 `ensureAssessment` 재사용해 vocab assessment 기본값 20 자동 생성, `board.test.ts`에 케이스 추가

## 작업 10이 또 두 세션 연속 막힘 (세션 10, 11)

- 질문: 작업 10(`/ui-check` 모바일)을 어떻게 진행할까요?
- 답: 내가 직접, 범위 더 쪼개서 — 이 세션에서 모바일만 먼저 끝내고 바로 커밋/완료 처리. PC(작업 11)는 다음 세션
- 날짜: 2026-12-16

## 작업 10이 세 번째로 막힘 (세션 11) — StudentCard.tsx 어휘 점수 input 누락 의심

- 질문: StudentCard.tsx 확인 후 계속할지, 작업을 더 쪼갤지, 다른 지시가 있는지
- 답: StudentCard.tsx 확인 후 계속 (권장안 채택)
- 날짜: 2026-12-16

## 작업 11이 두 세션 연속 막힘 (세션 13, 14)

- 질문: 작업11 ui-check 결과(가로 스크롤 없음, 카드 폭/정렬 일치 — 추가 차이 없음)로 마무리하고 다음으로 넘어가도 될까요?
- 답: 네, 마무리하고 진행
- 날짜: 2026-12-16
