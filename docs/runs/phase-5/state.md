---
phase: 5
status: running
branch: phase-5/report-export
doc: docs/plan/phases/phase-5-report-export.md
session: 1
started: 2026-12-16 07:59
updated: 2026-12-16 08:13
---
# Phase 5 실행 상태

## 작업
- [x] 1. `/db-change`: media_assets, report_media, share_links, share_views, export_batches, export_rows | 확인: 적용, 되돌리기 | 커밋: 062927c
- [x] 2. 저장소 버킷, 서명 URL 도우미, sharp 처리 + 테스트 | 확인: `process.test.ts` | 커밋: 69cc144
- [x] 3. 올리기 흐름(createUploadTargets, finalizeUpload), 보관, 첨삭 원문 | 확인: 로컬 Supabase에서 실제 업로드 | 커밋: c17f2d3
- [ ] 4. 원고와 사진 화면 | 확인: `/ui-check`
- [ ] 5. media-selection, 검토 화면 사진 카드 | 확인: 테스트, `/ui-check`
- [ ] 6. tokens, weekly view + 테스트 | 확인: `weekly.test.ts`
- [ ] 7. 리포트 컴포넌트, `/r/[token]`, 미리보기 라우트, 헤더 설정 | 확인: `/ui-check` (주간 시안과 나란히, 390px)
- [ ] 8. export rows, xlsx, 내려받기 라우트, markSent + 테스트 | 확인: `rows.test.ts`, `xlsx.test.ts`
- [ ] 9. 내보내기와 발송 화면, 홈, 서랍 구역 | 확인: `/ui-check`
- [ ] 10. e2e, check:copy, 점검 에이전트(pii, scope, copy, spec) | 확인: `/phase-close`
- [ ] 11. Vercel 미리보기 배포, 수동 확인 | 확인: 진행표 기록

## 지금 하던 일
- 작업 1~3 완료(DB 스키마, 저장소/sharp 처리, 업로드 흐름). 작업 3은 실제 로컬 Supabase(signed upload URL, PUT 업로드, download, sharp 회전+리사이즈+메타데이터 제거, 3변형 업로드, incoming 삭제, signed read URL 접근, media_assets insert)까지 임시 스크립트로 직접 확인함(cosmo-media-private 버킷이 이제 로컬에 생성돼 있음). 다음 세션: 작업 4 '원고와 사진 화면' (/t/photos, /ui-check)부터.

## 막힌 것
- 없음

## 세션 기록
| 세션 | 시작 | 끝 | 끝난 이유 | 완료한 작업 |
|---|---|---|---|---|
| 1 | 2026-12-16 07:59 | 2026-12-16 08:13 | 작업 수 | 1, 2, 3 |
