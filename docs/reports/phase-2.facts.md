# Phase 2 사실 모음 (자동 생성, 2026-12-15)

- 설계: docs/plan/phases/phase-2-roster.md
- 브랜치: phase-2/roster | 기준: origin/main | 시작: 2026-12-14 09:35
- 커밋 54개, 바뀐 파일 53개

## 커밋
- f2409c7 chore(phase-2): 체크포인트
- 514ed97 chore(phase-2): 체크포인트 - 점검 에이전트 3개 완료, 발견 5건 백로그 기록
- 4c59da4 chore(phase-2): 체크포인트
- cc24fd1 fix(roster): admin/students 필터, 호칭 josa 미리보기, e2e 담당 반 인원 확인
- 3c3226e wip(roster): 가져오기 머리글 검증 연결, seed 로컬 가드와 강사 배정
- 3ca9487 chore(roster): roster_imports.mapping PII 표시, 자동 정리는 백로그로
- 13fa4a1 fix(roster): assignTeachers에 지점 경계 검증 추가
- d9af66b chore(phase-2): 체크포인트
- 2296ae3 chore(phase-2): 작업 14 완료 기록
- 921aae9 fix(e2e): roster 테스트 데이터만 지우고 공용 계정은 건드리지 않음
- b317a7e chore(phase-2): 체크포인트
- 3f330a1 wip(roster): seed.ts 재구현, roster.spec.ts 작성 (미검증)
- 38aa8d6 chore(phase-2): 체크포인트
- 23ec40b chore(phase-2): 작업 13 완료 기록
- 0046048 feat(roster): 강사 /t/students 반과 학생 표, 서랍
- db0851d chore(phase-2): 작업 12 /ui-check 확인(로그인 보류, 패턴 확인)
- 359cc77 chore(phase-2): 체크포인트
- 941aa33 feat(roster): admin/roster-import 화면(반/학생 가져오기, 미리보기, 반영)
- 4f15103 chore(phase-2): 체크포인트
- 486ba20 chore(phase-2): 작업 11 완료 기록
- 6bda8a5 feat(roster): admin/roster-export 라우트 + 관리자 메뉴(반, 학생)
- 97070c2 docs(phase-2): 작업 10 ui-check 확인 기록 (비로그인 307만 확인)
- 9680fc2 chore(phase-2): 체크포인트
- 541f89c feat(roster): admin/students 화면(목록, 수정, 보호자, 반 이동)
- 45dac70 docs(phase-2): 작업 9 ui-check 확인 기록 (비로그인 307만 확인)
- 4e76279 chore(phase-2): 체크포인트
- 4b618da feat(roster): admin/classes 화면(목록, 수정, 담당 강사 지정)
- 86bb6af test(roster): getClass, listClassTeacherIds, listBranchTeachers, getGuardians, getStudentEnrollment 테스트 추가
- 373a9dc chore(phase-2): 체크포인트
- a71b712 chore(phase-2): 작업 7을 7~14로 쪼갬 (관리자 화면 4개 → 세부 작업)
- 5d5219e chore(phase-2): 체크포인트
- 4cf978b wip(roster): 관리자 화면용 쿼리 추가(getClass, listClassTeacherIds, listBranchTeachers, getGuardians, getStudentEnrollment)
- 4e670c6 chore(phase-2): 체크포인트
- a5e7da3 feat(roster): import 미리보기(반, 학생명부) 추가
- c3ece42 chore(phase-2): 체크포인트
- f82b822 chore(phase-2): 체크포인트
- 79b2679 feat(roster): import apply(반, 학생) 추가
- db25740 chore(phase-2): 체크포인트
- 4a48237 feat(roster): 클래스데이 가져오기 parse, courses, slot, roster 파싱
- 498ea0d chore(phase-2): 체크포인트
- 772db18 chore(phase-2): 작업4 완료 상태 갱신
- c1718da feat(roster): exportRoster xlsx 내려받기 추가
- beec246 chore(phase-2): 체크포인트
- e6747f5 test(roster): queries/actions 단위 테스트 추가 (PGlite)
- edadd00 chore(phase-2): 체크포인트
- 2226e77 feat(roster): 반/학생/보호자 조회와 액션, audit 기록 추가 (단위 테스트는 다음 세션)
- 82aee14 docs: Phase 2 상태 갱신 (작업 3 완료, 작업 4 시작)
- d21f0d7 feat(roster): 호칭용 이름 분리, 전화번호 정규화/가림 lib 추가
- e95371d chore(phase-2): 체크포인트
- 1726d8a chore(state): 작업 2 완료 기록
- 3a87893 feat(auth): scope에 classIds, classCondition, studentCondition, assertClass/assertStudent 추가
- 3b46557 chore(phase-2): 체크포인트 — 작업 1 완료, 한도로 세션 종료
- cf58342 feat(db): roster 테이블 추가 (classes, staff_class_assignments, students, enrollments, guardians, roster_imports)
- da36b4f chore(phase-2): 멈춤 항목 답 기록 — 퇴원생 정보는 무기한 보관(archived)

## 바뀐 파일 (폴더별)
| 폴더 | 파일 수 |
|---|---|
| docs/plan | 2 |
| docs/progress.md | 1 |
| docs/runs | 3 |
| docs/spec | 1 |
| drizzle/0001_dusty_kulan_gath.sql | 1 |
| drizzle/down | 1 |
| drizzle/meta | 2 |
| scripts/seed.ts | 1 |
| src/app | 10 |
| src/components | 4 |
| src/lib | 4 |
| src/server | 21 |
| tests/e2e | 2 |

## 마이그레이션
- drizzle/0001_dusty_kulan_gath.sql (down 있음)

## 마지막 verify
- typecheck: pass
- lint: pass
- test: pass (132 passed)
- test:guards: pass (13 passed | 2 skipped)
- check:copy: pass
- build: pass
- test:e2e: pass (10 passed)

## 완료 기준 (설계 문서에서, 결과는 에이전트가 채움)
- 가짜 과정 현황 → 반 4개, 가짜 학생명부 → 학생 8명이 미리보기 → 반영되고, 같은 파일을 다시 올리면 모두 '그대로'
- 이름에서 호칭용 이름이 자동으로 나뉘고 고칠 수 있음
- 강사가 다른 반 학생 주소로 들어가면 404

## 세션 기록
| 세션 | 시작 | 끝 | 끝난 이유 | 완료한 작업 |
|---|---|---|---|---|
| 1 | 2026-12-14 09:35 | 2026-12-14 09:46 | 한도 | 1 |
| 2 | 2026-12-14 09:48 | 2026-12-14 09:52 | 한도 | 2 |
| 3 | 2026-12-14 09:52 | 2026-12-14 10:00 | 한도 | 3 |
| 4 | 2026-12-14 10:13 | 2026-12-14 10:17 | 한도 |  |
| 5 | 2026-12-14 10:20 | 2026-12-14 10:26 | 한도 | 4 |
| 6 | 2026-12-14 10:29 | 2026-12-14 10:37 | 한도 | 5 |
| 7 | 2026-12-14 10:42 | 2026-12-15 02:07 | 한도 | 6 |
| 8 | 2026-12-15 02:08 | 2026-12-15 02:13 | 한도 |  |
| 9 | 2026-12-15 06:25 | 2026-12-15 06:29 | 한도 |  |
| 10 | 2026-12-15 06:30 | 2026-12-15 06:37 | 한도 | 7(사람이 쪼갬 지시, 재배치) |
| 11 | 2026-12-15 06:38 | 2026-12-15 06:44 | 한도 | 8 |
| 12 | 2026-12-15 06:45 | 2026-12-15 06:50 | 한도 | 9 |
| 13 | 2026-12-15 06:52 | 2026-12-15 06:57 | 한도 | 10, 11 |
| 14 | 2026-12-15 07:02 | 2026-12-15 07:16 | 한도 |  |
| 15 | 2026-12-15 07:17 | 2026-12-15 07:23 | 한도 | 12, 13 |
| 16 | 2026-12-15 07:24 | 2026-12-15 07:31 | 한도 |  |
| 17 | 2026-12-15 07:32 | 2026-12-15 07:36 | 한도 | 14 |
| 18 | 2026-12-15 08:00 | 2026-12-15 08:12 | 한도 |  |
| 19 | 2026-12-15 08:15 | 2026-12-15 08:20 | 한도 |  |
| 20 | 2026-12-15 08:24 | 2026-12-15 08:46 | 한도 |  |

## 멈춤 항목 답
# Phase 2 멈춤 항목 답

- 퇴원생 정보 보관 기간: 기본값대로 무기한 보관(archived), 자동 삭제 없음 (2026-12-14 사용자 답)
- 작업 14 e2e 실패 원인: Supabase를 켜기 전에 띄운 dev 서버가 3000번 포트에 남아 있었고, Playwright가 reuseExistingServer로 그 서버를 재사용함(새로 뜬 Supabase/GoTrue를 못 봄). 서버를 끄고 재기동 후 auth.spec.ts --project=desktop 5개 통과 확인. 코드 문제 아님 (2026-12-15 사용자 답)
- blocked 처리(두 세션 연속 완료 기록 없음 안전장치): 실제로는 작업 14 + spec-checker 지적사항까지 끝났고 verify:fast/e2e 통과 확인됨(커밋 cc24fd1). unblock 후 /phase-close 진행하기로 확인 (2026-12-15 사용자 답)
- phase-close 점검 에이전트(pii-auditor, spec-checker) 발견 3건(명단 양식/올리기 버튼 빠짐, 다른 반 404 e2e가 역할 차단만 증명, slot 미확정 구간 원본 일시 저장) 모두 지금 고치지 않고 백로그에 기록 후 닫기로 확인 (2026-12-15 사용자 답)

## 세션 20 종료 후 확인 (2026-12-15)
- 사용자: "이어서" 진행 승인. 보고서 작성 시 반영할 두 가지:
  1. 완료 기준 3(다른 반 학생 주소 404)은 '통과'로 적지 않는다. 강사용 학생 상세 주소가 없어 문구 그대로는 확인 대상이 없다고 적고, 대신 e2e(담당 반 6명만 보임)와 scope.test.ts의 assertStudent notFound로 확인했다고 적는다.
  2. backlog.md의 roster_imports preview PII 정리 2건 라벨을 [이후] → [운영 전, Phase 5 배포 전]으로 바꾼다. 보고서 '남은 문제'에도 이 라벨로 적는다.
