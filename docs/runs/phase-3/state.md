---
phase: 3
status: blocked
branch: phase-3/lessons
doc: docs/plan/phases/phase-3-lessons.md
session: 1
started: 2026-12-15 09:34
updated: 2026-12-15 11:24
---
# Phase 3 실행 상태

## 작업
- [~] 1. `/db-change`: class_weeks, lesson_records, assessments, assessment_results, assignments, assignment_status. 데이터 모델 문서 수정 | 확인: 적용, 되돌리기
- [ ] 2. analytics weekly, lib date + 테스트 | 확인: `pnpm test`
- [ ] 3. lessons 모듈 (listWeeks, ensureWeek, getWeekBoard, saveRecord) + 테스트 | 확인: `board.test.ts`, `scope.test.ts`
- [ ] 4. assessments 모듈 + 테스트 | 확인: `score.test.ts`
- [ ] 5. assignments 모듈 + 테스트 | 확인: 단위 테스트
- [ ] 6. 상단 반, 주차 선택 + 자동 저장 상태 | 확인: `/ui-check`
- [ ] 7. 수업 기록 화면 | 확인: `/ui-check` (390px, 시안 비교)
- [ ] 8. 과제 관리 화면 | 확인: `/ui-check`
- [ ] 9. 반과 학생 열, 서랍 그래프, 홈 카드 | 확인: `/ui-check`
- [ ] 10. e2e | 확인: `pnpm test:e2e`

## 지금 하던 일
- 작업 1: lessons 스키마(class_weeks, lesson_records, assessments, assessment_results, assignments, assignment_status) + 마이그레이션 0002 생성 완료, 커밋함. docs/spec/data-model.md는 이미 설계 상태로 맞음(수정 불필요). pnpm db:migrate가 ECONNREFUSED 127.0.0.1:54322로 실패 — Docker Desktop이 꺼져 있어 로컬 Supabase(DB) 컨테이너가 안 떠 있음. Docker Desktop 켜고 `pnpm exec supabase start`(또는 기존 기동 방법) 후 pnpm db:migrate → pnpm db:rollback → pnpm db:migrate부터 이어서 할 것. 주의: drizzle-kit CLI는 migrate 실패 시 에러 메시지를 출력하지 않는 버그가 있음(TUI가 err 객체를 무시) — 디버그가 필요하면 drizzle-orm/postgres-js/migrator의 migrate()를 직접 호출하는 임시 스크립트로 확인

## 막힌 것
- 로컬 Docker Desktop이 꺼져 있어 Supabase 로컬 DB(127.0.0.1:54322)에 연결 못함 → pnpm db:migrate 실행 불가. 사람이 Docker Desktop(그리고 필요하면 supabase local stack)을 켠 뒤 "이어서"라고 하면 재개

## 세션 기록
| 세션 | 시작 | 끝 | 끝난 이유 | 완료한 작업 |
|---|---|---|---|---|
| 1 | 2026-12-15 09:34 | 2026-12-15 11:24 | 막힘 |  |
