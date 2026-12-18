---
phase: 5.5
status: running
branch: phase-5.5/qa
doc: docs/plan/phases/phase-5.5-qa.md
session: 12
started: 2026-12-17 10:14
updated: 2026-12-18 06:07
sessionHead: b37611a64e1a501bd44869f4d209f3dd6d08471d
---
# Phase 5.5 실행 상태

## 작업
- [x] 1. 준비: 버전 라우트, 배포 대기, token_hash 콜백, 점검 데이터, Playwright qa 설정 (2절) | 확인: 미리보기에서 점검 계정 5개가 로그인되는 `tests/qa/setup.spec.ts` | 커밋: 57af5db
- [x] 2. (레거시) 관점 E 배포 환경 | 확인: `docs/qa/legacy/checklist-55.md` | 커밋: 4dd59be
- [x] 3. 시나리오 S01 새 학기 시작 + S05 측정 도우미 | 확인: `qa.mjs show S`에서 QA-S01 통과 | 커밋: e6e3a0a
- [ ] 4. 시나리오 S02 한 주 리포트 만들어 보내기 + 결과물 묶음 | 확인: QA-S02 통과
- [ ] 5. 시나리오 S03 까다로운 한 주 | 확인: QA-S03 통과
- [ ] 6. 시나리오 S04 남의 눈으로, S05 로그 검사 | 확인: QA-S04, QA-S05 통과
- [ ] 7. 마무리: 결과물 묶음과 사람 확인(H) 목록을 사용자에게 보내고 결과 기록, 점검 에이전트 4개, 시나리오 전체 회귀, DB 비우기 | 확인: `/phase-close`

## 지금 하던 일
- QA-S02 조사 끝, 작성 시작 전. qa-teacher=class1(점검반1 독해반, 학생8: 김하준 이서윤 박지호 최수아 최수빈 정유진 강민서 신아린, 전원 보호자번호 있음, 새 주차라 수업기록 0건)로 진행. 단계 계획(9단계): [1]/t/record 전체학생 메모+출결(출결 기본 출석) 저장 → lessonRecords 생겨야 photos/homework에 학생목록 뜸(확인함, 빈 주차는 0명) [2]어휘점수: vocabMaxScore input onChange 안 치면 assessment row 자체가 안 생겨 StudentCard에 점수칸 안 뜸, 반드시 값 변경 트리거 필요. +/t/homework 반공통 과제 추가(이번주→다음주 마감이라 완료체크 불필요, 과제 열 단순 생성만 확인) [3]/t/photos: 첨삭본(학생지정,stage=marked필수아님) + 판서(반전체,student= 반전체자료 빈값) 업로드, fixtures/qa/photo-correction.sample.jpg·photo-board.sample.jpg 새로 만듦(sharp로 생성, generate.mjs에 추가됨, 커밋 b6bda0a). input[type=file] hidden 2개(카메라/파일선택), name속성없어 라벨텍스트로 locator 찾아야(소스: PhotosBoard.tsx) [4]/t/review/[weekId]: FeedbackEditor 강점/보완점/코멘트 입력 → 금지표현 피하려면 합니다체 평이한 문장. export 조건(rows.ts classifyStudents) 확인함: 승인(approved)+메모비어있지않음+결석아님+보호자있음 전부 있어야 export에 포함됨. 강점/보완점/코멘트 입력칸이 label 연결 안 돼 있던 걸 htmlFor/id로 고침(StudentCard, FeedbackReviewScreen, 커밋 b6bda0a) → getByLabel 가능해짐 [5]문자미리보기: review 화면 우측 '학부모 휴대폰 미리보기'에 이미 보임, 별도 화면 아님 [6]/t/send: '클래스데이용 엑셀 내려받기' 링크 클릭→download 이벤트로 받아 ExcelJS로 파싱(sheet='SMS수신자', headerRow4, startRow5, 컬럼 C=문자 D=학생명 E=반 F=주차 G=수업 H=어휘 I=과제 J=강점 K=보완점 L=링크 M=기한 - config/cosmo/classday-export.json 확인함). L열 링크서 토큰 추출(DB엔 tokenHash만 있어 평문 토큰은 엑셀에서만 구할 수 있음) [7]anon 컨텍스트로 /r/<token> 열기 [8]/t/send 4개 체크박스 체크 후 '발송 완료로 표시'(처음엔 disabled) [9]열람표시: /t/send 새로고침해 발송이력 viewRate나 상태 확인(소스 서버쪽 rows.ts의 history.viewRate 참고, 화면 쪽 정확한 라벨 아직 못 봄 - /t/send는 과제/사진 전에는 학생 0명이라 이력 섹션 비어있어 못 봤음). 아직 tests/qa/S02-*.spec.ts 파일 자체는 안 씀 - 다음 세션은 바로 뼈대 작성+qa:try로 시작.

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
| 8 | 2026-12-18 02:53 | 2026-12-18 03:13 | 한도 | BUG-005, sync 1 | 3 | 235k |
| 9 | 2026-12-18 03:19 | 2026-12-18 03:39 | 한도 | sync 1 | 4 | 202k |
| 10 | 2026-12-18 04:15 | 2026-12-18 04:31 | 한도 |  | 1 | 87k→209k |
| 11 | 2026-12-18 04:51 | 2026-12-18 05:15 | 한도 |  | 1 | 31k→220k |
| 12 | 2026-12-18 05:40 | 2026-12-18 06:07 | 한도 | BUG-007, try QA-S01 [5/ 통과, try QA-S01 [7/ 통과, sync 1, sync 1, 3 | 6 | 30k→211k |
