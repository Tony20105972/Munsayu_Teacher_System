# Phase 5 사실 모음 (자동 생성, 2026-12-16)

- 설계: docs/plan/phases/phase-5-report-export.md
- 브랜치: phase-5/report-export | 기준: origin/main | 시작: 2026-12-16 07:59
- 커밋 24개, 바뀐 파일 77개

## 커밋
- 5008d0e chore(phase-5): 체크포인트
- 1bb9353 chore(phase-5): 작업 9 완료 기록
- 9cf1f3f feat(teacher): 내보내기와 발송 화면, 홈, 학생 서랍 구역
- 6ee1281 chore(phase-5): 작업 8 완료 기록
- eea1505 feat(export): 주간 클래스데이 내보내기 rows, xlsx, markSent
- bd9c40b chore(phase-5): 체크포인트
- bf354ea feat(report): 주간 리포트 /ui-check용 시드 데이터(seedWeeklyReportDemo)
- 43ece00 chore(phase-5): 체크포인트
- ee6ac2f feat(report): 주간 리포트 컴포넌트, /r/[token], 강사 미리보기 라우트
- ae639df docs(backlog): revokeShareLink 취소 범위 제한 기록 (scope-auditor 지적)
- 9f5fe4f fix(report): getWeeklyByToken에서 targetType이 weekly인지 명시적으로 확인
- f6719a0 chore(phase-5): 작업 6 완료 기록
- 5ea3911 feat(report): 토큰 링크, 주간 리포트 데이터(tokens, weekly) + 테스트
- bb90a73 chore(phase-5): 체크포인트
- 4866c2c feat(report): 리포트에 넣을 사진 선택, 검토 화면 사진 카드 추가
- 37e5874 feat(photos): 원고와 사진 화면
- a3272a0 chore(phase-5): 체크포인트
- c17f2d3 feat(media): 업로드 흐름(createUploadTargets, finalizeUpload), 보관, 첨삭 원문 수정
- 7b81207 chore(phase-5): 작업 2 완료 기록
- 69cc144 feat(media): 저장소 서명 URL, sharp 회전·리사이즈 처리 + 테스트
- cae2c80 chore(phase-5): 작업 1 완료 기록
- 062927c feat(db): media_assets, report_media, share_links, share_views, export_batches, export_rows 추가
- 3a6567c chore(phase-5): 실행 시작
- 732bf7f chore(phase-5): 멈춤 항목 답 기록

## 바뀐 파일 (폴더별)
| 폴더 | 파일 수 |
|---|---|
| config/cosmo | 1 |
| docs/plan | 1 |
| docs/progress.md | 1 |
| docs/runs | 3 |
| docs/spec | 1 |
| drizzle/0004_typical_aqueduct.sql | 1 |
| drizzle/down | 1 |
| drizzle/meta | 2 |
| next.config.ts | 1 |
| scripts/seed.ts | 1 |
| src/app | 13 |
| src/components | 24 |
| src/lib | 1 |
| src/server | 26 |

## 마이그레이션
- drizzle/0004_typical_aqueduct.sql (down 있음)

## 마지막 verify
- typecheck: pass
- lint: pass
- test: pass (244 passed)
- test:guards: pass (13 passed | 2 skipped)
- check:copy: pass

## 완료 기준 (설계 문서에서, 결과는 에이전트가 채움)
- 엑셀 → 클래스데이 업로드 → 내 휴대폰 LMS 수신 → 링크로 리포트 열림 → 열람 기록 확인
- 첨삭본 3단계가 리포트 '이번 주 글쓰기'에 나오고 확대 보기가 카카오톡 인앱 브라우저에서 됨
- 링크 미리보기와 저장 경로에 학생 이름이 없음, 사진에 위치 정보가 없음

## 세션 기록
| 세션 | 시작 | 끝 | 끝난 이유 | 완료한 작업 |
|---|---|---|---|---|
| 1 | 2026-12-16 07:59 | 2026-12-16 08:13 | 작업 수 | 1, 2, 3 |
| 2 | 2026-12-16 08:13 | 2026-12-16 08:37 | 한도 | 4, 5 |
| 3 | 2026-12-16 08:52 | 2026-12-16 09:32 | 한도 |  |
| 4 | 2026-12-16 11:10 | 2026-12-16 11:20 | 한도 | 7 |
| 5 | 2026-12-16 11:37 | 2026-12-16 21:05 | 컨텍스트 경고 | 8, 9 |

## 멈춤 항목 답
# Phase 5 멈춤 항목 답

| 항목                      | 답                                                                                              | 날짜       |
| ------------------------- | ----------------------------------------------------------------------------------------------- | ---------- |
| 엑셀 A열 수신자 이름 형식 | 기본값 그대로: `{학생명} 보호자` (`config/cosmo/classday-export.json`의 `recipient.nameFormat`) | 2026-12-16 |
| 리포트 도메인             | 기본값 그대로: Vercel 기본 주소로 시작. 학원 도메인 연결은 나중에 config만 바꿔 전환            | 2026-12-16 |
