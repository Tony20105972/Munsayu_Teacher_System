# 데이터 모델

- 상태: **설계 확정, 구현 전**. 열 단위 정의는 각 Phase 상세 설계(`docs/plan/phases/phase-N-*.md`) 1절이 원본이다. 이 문서는 한눈에 보는 목록이다
- 구현하면서 바뀐 점은 상세 설계와 이 문서를 같은 커밋에서 고친다. 구현을 마친 테이블은 상태를 `구현됨`으로
- 모든 테이블은 Postgres **`app` 스키마** (`public`은 Supabase REST로 노출되므로 쓰지 않음)
- 공통 열: `id uuid pk default gen_random_uuid()`, `created_at`, `updated_at` (`timestamptz`)
- `PII` 열은 로그, AI 요청, URL, 저장 경로에 넣지 않는다

| Phase    | 테이블                    | 핵심                                                                                                                                                                                                            | 상태   |
| -------- | ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| 1        | `branches`                | name(unique), phone, address                                                                                                                                                                                    | 구현됨 |
| 1        | `staff`                   | auth_user_id, email(unique, 소문자), name, role(`hq_admin`, `branch_manager`, `teacher`), branch_id, active, last_login_at                                                                                      | 구현됨 |
| 1        | `audit_logs`              | actor_staff_id, action, target_type, target_id, branch_id, summary(PII 없음)                                                                                                                                    | 구현됨 |
| 2        | `classes`                 | branch_id, name, grade, weekday(0~6), start_time, end_time, track(독해반, 논리반), classday_label(클래스데이 출석반 원문, unique per branch), active, archived_at                                               | 구현됨 |
| 2        | `staff_class_assignments` | (staff_id, class_id)                                                                                                                                                                                            | 구현됨 |
| 2        | `students`                | branch_id, name `PII`, given_name `PII`, grade, school `PII`, status(enrolled, paused, left), spectrum_student_id, archived_at                                                                                  | 구현됨 |
| 2        | `enrollments`             | student_id, class_id, start_date, end_date                                                                                                                                                                      | 구현됨 |
| 2        | `guardians`               | student_id, name `PII`(없을 수 있음), relation(없을 수 있음), phone `PII`(숫자만), is_primary, active                                                                                                           | 구현됨 |
| 2        | `roster_imports`          | branch_id, kind(courses, roster), created_by, file_name, course_slot, mapping `PII`(반영 후 null), rows `PII`(반영 후 null), summary, status                                                                    | 구현됨 |
| 3        | `class_weeks`             | class_id, date, topic, topic_note, home_question. unique(class_id, date)                                                                                                                                        | 구현됨 |
| 3        | `lesson_records`          | class_week_id, student_id, attendance(present, late, absent), memo, memo_updated_at                                                                                                                             | 구현됨 |
| 3        | `assessments`             | class_week_id, kind(vocab, reading, writing), title, max_score                                                                                                                                                  | 구현됨 |
| 3        | `assessment_results`      | assessment_id, student_id, score                                                                                                                                                                                | 구현됨 |
| 3        | `assignments`             | class_id, assigned_week_id, due_date, kind(reading, exercise, rewrite, other), title, student_id(null이면 반 공통)                                                                                              | 구현됨 |
| 3        | `assignment_status`       | (assignment_id, student_id), done, checked_by, checked_at                                                                                                                                                       | 구현됨 |
| 4        | `feedback_drafts`         | lesson_record_id(unique), status(draft, needs_fix, approved), final_*(강사 문장), issues, written_by, approved_by, approved_at                                                                                  | 구현됨 |
| 5        | `media_assets`            | branch_id, class_id, class_week_id, student_id(null이면 반 전체), kind(correction, worksheet, board, other), stage(draft, marked, final), assignment_id, key_original, key_display, key_thumb, correction_notes | 구현됨 |
| 5        | `report_media`            | (feedback_draft_id, media_asset_id), included (기본 규칙과 다를 때만)                                                                                                                                           | 구현됨 |
| 5        | `share_links`             | target_type(weekly, monthly), target_id, student_id, token_hash(unique), expires_at, revoked_at                                                                                                                 | 구현됨 |
| 5        | `share_views`             | share_link_id, viewed_at                                                                                                                                                                                        | 구현됨 |
| 5        | `export_batches`          | branch_id, kind, class_week_id, month, row_count, exported_by, sent_marked_at                                                                                                                                   | 구현됨 |
| 5        | `export_rows`             | export_batch_id, student_id, guardian_id, share_link_id                                                                                                                                                         | 구현됨 |
| 6        | `export_handoffs`         | class_week_id, recipient_staff_id, sender_staff_id, sent_at (ADR 0018)                                                                                         | 확정   |
| 6        | `app_settings`            | key(pk), value, updated_by                                                                                                                                                                                      | 설계   |
| 7        | `monthly_reports`         | student_id, class_id, month, stats, timeline, final_summary, final_next, best_media_id, best_note, status                                                                                                       | 설계   |
| 9 (선택) | `ai_runs`                 | purpose, model, prompt_version, input_hash, status, output(이름 없음), 토큰, cost_usd, latency_ms                                                                                                               | 설계   |
| 9 (선택) | 열 추가                   | feedback_drafts, monthly_reports에 draft__, source_hash, ai_run_id / media_assets에 key_masked, mask_rects, ocr__                                                                                               | 설계   |

## 화면 표시 이름

| 값                                                             | 표시                                           |
| -------------------------------------------------------------- | ---------------------------------------------- |
| attendance present / late / absent                             | 출석 / 지각 / 결석                             |
| student status enrolled / paused / left                        | 재원 / 휴원 / 퇴원                             |
| assignment kind reading / exercise / rewrite / other           | 책 읽기 / 독해 문제 / 고쳐 쓰기 / 기타         |
| assessment kind vocab / reading / writing                      | 어휘 / 독해 / 논술                             |
| media kind correction / worksheet / board / other              | 첨삭본 / 활동지 / 판서 / 기타                  |
| media stage draft / marked / final                             | 초고 / 첨삭 / 고쳐 쓴 글                       |
| feedback status draft / needs_fix / approved (+ 행 없음, 결석) | 작성 중 / 검사 경고 / 승인됨 (+ 작성 전, 결석) |

## 정해진 계산 (`src/server/analytics/`)

- 어휘 성취도 % = `round(score / max_score × 100)`
- 이번 주 과제 = `due_date`가 그 수업일인 반 공통 + 그 학생 개별 과제, 완료 = 상태 행 `done = true`
- 지난주 비교 = `compareWeeks` (up, same, down, none)
- 월간 평균 = 어휘 기록 있는 주의 평균, 완료율 = 그 달 done 합 / 전체 합, 추이 = 첫 기록 주와 마지막 기록 주 차이 ±3%p
