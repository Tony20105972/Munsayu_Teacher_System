---
phase: 5
status: running
branch: phase-5/report-export
doc: docs/plan/phases/phase-5-report-export.md
session: 2
started: 2026-12-16 07:59
updated: 2026-12-16 08:36
---
# Phase 5 실행 상태

## 작업
- [x] 1. `/db-change`: media_assets, report_media, share_links, share_views, export_batches, export_rows | 확인: 적용, 되돌리기 | 커밋: 062927c
- [x] 2. 저장소 버킷, 서명 URL 도우미, sharp 처리 + 테스트 | 확인: `process.test.ts` | 커밋: 69cc144
- [x] 3. 올리기 흐름(createUploadTargets, finalizeUpload), 보관, 첨삭 원문 | 확인: 로컬 Supabase에서 실제 업로드 | 커밋: c17f2d3
- [x] 4. 원고와 사진 화면 | 확인: `/ui-check` | 커밋: 37e5874
- [~] 5. media-selection, 검토 화면 사진 카드 | 확인: 테스트, `/ui-check`
- [ ] 6. tokens, weekly view + 테스트 | 확인: `weekly.test.ts`
- [ ] 7. 리포트 컴포넌트, `/r/[token]`, 미리보기 라우트, 헤더 설정 | 확인: `/ui-check` (주간 시안과 나란히, 390px)
- [ ] 8. export rows, xlsx, 내려받기 라우트, markSent + 테스트 | 확인: `rows.test.ts`, `xlsx.test.ts`
- [ ] 9. 내보내기와 발송 화면, 홈, 서랍 구역 | 확인: `/ui-check`
- [ ] 10. e2e, check:copy, 점검 에이전트(pii, scope, copy, spec) | 확인: `/phase-close`
- [ ] 11. Vercel 미리보기 배포, 수동 확인 | 확인: 진행표 기록

## 지금 하던 일
- 작업 5(media-selection, 검토 화면 사진 카드) 완료: src/server/report/media-selection.ts(listReportMedia/setReportMedia/defaultIncluded), feedback/actions.ts의 loadDraftContext를 export해 재사용(approved-only 가드 회피 아님 - report 모듈이 feedbackDrafts 테이블을 직접 안 건드리게 해서 가드 조건 자체가 해당 없음), FeedbackReviewScreen에 '리포트에 넣을 사진' 카드 추가(토글, 고쳐 쓴 글 없음 안내). 테스트: media-selection.test.ts(순수함수 + createTestDb 통합, storage는 vi.mock). /ui-check: 실제 DB에 이 draftId용 media_assets가 없어 빈 상태만 캡처 확인(크래시 없음, 레이아웃 정상); 사진이 채워진 상태의 시각 비교는 다음 세션에서 시드 데이터로 재확인 필요. 다음 작업: 6. tokens, weekly view + 테스트 | weekly.test.ts

## 막힌 것
- 없음

## 세션 기록
| 세션 | 시작 | 끝 | 끝난 이유 | 완료한 작업 |
|---|---|---|---|---|
| 1 | 2026-12-16 07:59 | 2026-12-16 08:13 | 작업 수 | 1, 2, 3 |
| 2 | 2026-12-16 08:13 |  |  | 4 |
