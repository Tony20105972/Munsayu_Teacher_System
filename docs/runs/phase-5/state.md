---
phase: 5
status: blocked
branch: phase-5/report-export
doc: docs/plan/phases/phase-5-report-export.md
session: 4
started: 2026-12-16 07:59
updated: 2026-12-16 11:20
---
# Phase 5 실행 상태

## 작업
- [x] 1. `/db-change`: media_assets, report_media, share_links, share_views, export_batches, export_rows | 확인: 적용, 되돌리기 | 커밋: 062927c
- [x] 2. 저장소 버킷, 서명 URL 도우미, sharp 처리 + 테스트 | 확인: `process.test.ts` | 커밋: 69cc144
- [x] 3. 올리기 흐름(createUploadTargets, finalizeUpload), 보관, 첨삭 원문 | 확인: 로컬 Supabase에서 실제 업로드 | 커밋: c17f2d3
- [x] 4. 원고와 사진 화면 | 확인: `/ui-check` | 커밋: 37e5874
- [x] 5. media-selection, 검토 화면 사진 카드 | 확인: 테스트, `/ui-check` | 커밋: 4866c2c
- [x] 6. tokens, weekly view + 테스트 | 확인: `weekly.test.ts` | 커밋: 5ea3911
- [ ] 7. 리포트 컴포넌트, `/r/[token]`, 미리보기 라우트, 헤더 설정 | 확인: `/ui-check` (주간 시안과 나란히, 390px)
- [ ] 8. export rows, xlsx, 내려받기 라우트, markSent + 테스트 | 확인: `rows.test.ts`, `xlsx.test.ts`
- [ ] 9. 내보내기와 발송 화면, 홈, 서랍 구역 | 확인: `/ui-check`
- [ ] 10. e2e, check:copy, 점검 에이전트(pii, scope, copy, spec) | 확인: `/phase-close`
- [ ] 11. Vercel 미리보기 배포, 수동 확인 | 확인: 진행표 기록

## 지금 하던 일
- 작업 7 /ui-check 진행 중: db:seed에 seedWeeklyReportDemo 추가(승인된 주간 피드백+첨삭 3단계+활동지/판서+공유링크). /r/[token] 390px 캡처 확인함 — header/kpis/lesson/notes/comment/writing(탭3+첨삭원문)/gallery/homeQuestion/footer 전부 시안과 구조 일치. 떠있는 'N' 동그라미는 next dev 오버레이(실제 버그 아님, 빌드에선 안 보임). 남은 것: desktop 캡처 비교, /t/preview/weekly/<draftId> 강사 로그인 캡처(mailpit 경유, draftId는 db:seed 출력에 매번 찍힘 — 재실행해도 같은 draftId 재사용됨), WritingSection에 assignmentId 연결된 케이스(과제명 있는 박스)는 아직 시드에 없음(선택사항, 지금은 fallback '이번 주 글쓰기'만). 그 다음 /ui-check 결과 기록하고 작업 8(export rows, xlsx)로

## 막힌 것
- 두 세션 연속 완료한 작업 없음 (작업 7): 작업을 쪼개거나 읽는 양을 줄여야 함. 사람이 확인 후 `state.mjs unblock`

## 세션 기록
| 세션 | 시작 | 끝 | 끝난 이유 | 완료한 작업 |
|---|---|---|---|---|
| 1 | 2026-12-16 07:59 | 2026-12-16 08:13 | 작업 수 | 1, 2, 3 |
| 2 | 2026-12-16 08:13 | 2026-12-16 08:37 | 한도 | 4, 5 |
| 3 | 2026-12-16 08:52 | 2026-12-16 09:32 | 한도 |  |
| 4 | 2026-12-16 11:10 | 2026-12-16 11:20 | 한도 |  |
