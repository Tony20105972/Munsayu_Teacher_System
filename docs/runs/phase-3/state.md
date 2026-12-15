---
phase: 3
status: running
branch: phase-3/lessons
doc: docs/plan/phases/phase-3-lessons.md
session: 6
started: 2026-12-15 09:34
updated: 2026-12-15 12:15
---

# Phase 3 실행 상태

## 작업

- [x] 1. `/db-change`: class_weeks, lesson_records, assessments, assessment_results, assignments, assignment_status. 데이터 모델 문서 수정 | 확인: 적용, 되돌리기 | 커밋: d27e9e0
- [x] 2. analytics weekly, lib date + 테스트 | 확인: `pnpm test` | 커밋: 8a0b03e
- [x] 3. lessons 모듈 (listWeeks, ensureWeek, getWeekBoard, saveRecord) + 테스트 | 확인: `board.test.ts`, `scope.test.ts` | 커밋: 70a73ad
- [x] 4. assessments 모듈 + 테스트 | 확인: `score.test.ts` | 커밋: 05ef4e1
- [x] 5. assignments 모듈 + 테스트 | 확인: 단위 테스트 | 커밋: 4c1d1fe
- [x] 6. 상단 반, 주차 선택 + 자동 저장 상태 | 확인: `/ui-check` | 커밋: 9959966
- [ ] 7. 수업 기록 화면 | 확인: `/ui-check` (390px, 시안 비교)
- [ ] 8. 과제 관리 화면 | 확인: `/ui-check`
- [ ] 9. 반과 학생 열, 서랍 그래프, 홈 카드 | 확인: `/ui-check`
- [ ] 10. e2e | 확인: `pnpm test:e2e`

## 지금 하던 일

- 작업 6 `/ui-check` 완료, 6번 [x]. `supabase start`로 로컬 스택 기동(이미 떠 있었음), `pnpm db:seed`(기존 데이터, 추가 0), `pnpm dev` 백그라운드 기동 후 Playwright로 `seed-teacher@cosmo.test` 실제 매직링크 로그인(Mailpit에서 verify 링크 추출)까지 해서 `/t`, `/t/students`를 390px·1366px로 캡처(`artifacts/screens/t_home_mobile.png`, `t_students_mobile.png`, `t_students_desktop.png`, gitignore됨, 커밋 대상 아님). 결과: 상단 바에 반 이름(예비6 논리반), 주차 select(12월 2주차 선택됨), 저장 상태("모든 내용 저장됨", 시안 텍스트와 동일), 강사 이름, 로그아웃이 모두 보임. 390px 가로 스크롤 없음(`scrollWidth > innerWidth` false 확인), 콘솔 에러 없음. `pnpm screens` 스크립트 자체는 비로그인 컨텍스트라 `/t`가 `/login`으로 리다이렉트되므로 이번엔 Playwright MCP로 직접 로그인해 캡처함 — 다음 작업 7, 8, 9의 `/ui-check`도 이 방식(매직링크 로그인 후 MCP 스크린샷)을 쓰면 됨. `/t` 홈은 아직 스텁("담당 반이 아직 없습니다", 작업 9/Phase 5 몫)이라 그대로 둠. 다음은 작업 7: 수업 기록 화면(`/t/record/[weekId]`). `docs/plan/phases/phase-3-lessons.md` 4절 표, '자동 저장' 절 참고.

## 막힌 것

- 없음

## 세션 기록

| 세션 | 시작             | 끝               | 끝난 이유 | 완료한 작업 |
| ---- | ---------------- | ---------------- | --------- | ----------- |
| 1    | 2026-12-15 09:34 | 2026-12-15 11:24 | 막힘      |             |
| 2    | 2026-12-15 11:30 | 2026-12-15 11:49 | 한도      | 1, 2, 3     |
| 3    | 2026-12-15 11:53 | 2026-12-15 11:57 | 한도      | 4           |
| 4    | 2026-12-15 12:01 | 2026-12-15 12:05 | 한도      | 5           |
| 5    | 2026-12-15 12:09 | 2026-12-15 12:15 | 한도      |             |
| 6    | 2026-12-15 12:22 |                  |           |             |
