---
phase: 4
status: running
branch: phase-4/feedback
doc: docs/plan/phases/phase-4-feedback.md
session: 2
started: 2026-12-16 06:42
updated: 2026-12-16 07:17
---
# Phase 4 실행 상태

## 작업
- [x] 1. `/db-change`: feedback_drafts | 확인: 적용, 되돌리기
- [x] 2. 문장 모음 config + 스키마 + 테스트 | 확인: `index.test.ts`, `pnpm check:copy` | 커밋: 이미 이전 세
- [x] 3. honorific, validate, effective + 테스트 | 확인: 단위 테스트
- [x] 4. board, actions + 테스트 | 확인: `actions.test.ts`
- [ ] 5. 수업 기록 버튼, 주간 피드백 화면, 메뉴 배지 | 확인: `/ui-check` (시안 비교, 차이는 기록)
- [ ] 6. e2e | 확인: `pnpm test:e2e`

## 지금 하던 일
- 작업 5: /ui-check 진행 중. 로그인 세션이 필요해(dev DB, 실제 Supabase magic link) artifacts/ui_check_review.mjs(gitignore됨, 커밋 안 함)로 임시 스크립트 작성해 mailpit 경유 로그인 후 weekId=55bdca93-79e0-468d-9608-da4301bcd0ae(학생 데이터 있는 주차)로 /t/review 캡처 완료, mockup_COSMO_강사페이지_시안.html의 '#review' 섹션도 클릭해 캡처함. 비교 시작: 구조는 대체로 일치(학생목록/출결·어휘·과제·메모/강점·보완점·코멘트/학부모 문장 미리보기/검사 통과 모두 승인/지난주 문장 가져오기). 차이 후보로 확인 중이던 것: (1) 자동 검사 섹션 제목이 구현은 '자동 검사', 시안은 '자동 검증' - 문구 차이 의도적인지 확인 필요 (2) 통과 시 구현은 '검사를 모두 통과했습니다' 한 줄 요약만 보여주는데 시안은 4개 항목 체크리스트를 항상 보여줌 - needs_fix 상태일 때 구현이 항목별로 보여주는지 FeedbackReviewScreen.tsx 코드 확인 필요 (3) SMS 미리보기 템플릿 문구가 시안과 다름(이전 phase/report에서 이미 정해진 템플릿일 가능성 높음, 재확인) (4) 메뉴 배지 숫자는 오늘 날짜가 seed 주차와 안 맞아 0으로 안 보임(알려진 픽스처 날짜 차이, 버그 아님). 다음 세션: FeedbackReviewScreen.tsx와 styles 확인해 위 3가지(자동검사 문구, 체크리스트 표시 조건, SMS 템플릿 출처)를 시안/스펙 문서와 대조 후 '고칠 것/의도한 차이'로 진행표에 기록 → e2e(작업 6) 진행.

## 막힌 것
- 없음

## 세션 기록
| 세션 | 시작 | 끝 | 끝난 이유 | 완료한 작업 |
|---|---|---|---|---|
| 1 | 2026-12-16 06:42 | 2026-12-16 07:09 | 한도 | 1, 2, 3, 4 |
| 2 | 2026-12-16 07:11 | 2026-12-16 07:17 | 한도 |  |
