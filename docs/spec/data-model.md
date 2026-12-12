# 데이터 모델 초안

- 상태: **초안**. 각 Phase에서 `/db-change`로 확정하고, 확정한 테이블은 이 문서의 표시를 `확정`으로 바꾼다
- 공통 열: `id uuid pk`, `created_at`, `updated_at`. 지점에 속하는 데이터는 `branch_id` (scopeFor용)
- `PII` 표시 열은 로그, AI 요청, URL에 넣지 않는다

## Phase 1: 조직, 권한
| 테이블 | 주요 열 | 상태 |
|---|---|---|
| `branches` | name, phone, address | 초안 |
| `staff` | name, email(unique), role(`hq_admin`, `branch_manager`, `teacher`), branch_id, active | 초안 |
| `staff_class_assignments` | staff_id, class_id | 초안 |
| `audit_logs` | actor_id, action, target_type, target_id, summary(json, PII 제외), at | 초안 |

## Phase 2: 학생, 반
| 테이블 | 주요 열 | 상태 |
|---|---|---|
| `classes` | branch_id, name, grade, weekday, start_time, end_time, track(`독해반`, `논리반`), active | 초안 |
| `students` | branch_id, name `PII`, given_name `PII`, grade, school `PII`, status(재원, 휴원, 퇴원), spectrum_student_id, archived_at | 초안 |
| `enrollments` | student_id, class_id, start_date, end_date | 초안 |
| `guardians` | student_id, name `PII`, relation, phone `PII`, is_primary, active, photo_consent(bool) | 초안 |

## Phase 3: 수업, 성적, 과제
| 테이블 | 주요 열 | 상태 |
|---|---|---|
| `class_weeks` | class_id, week_no, date, topic, topic_note, home_question, vocab_max | 초안 |
| `lesson_records` | class_week_id, student_id, attendance(출석, 지각, 결석), memo(강사 메모) | 초안 |
| `assessments` | class_week_id, kind(어휘, 독해, 논술), max_score | 초안 |
| `assessment_results` | assessment_id, student_id, score | 초안 |
| `assignments` | class_id, assigned_week_id, due_week_id, kind(책 읽기, 독해 문제, 고쳐 쓰기, 기타), title, student_id(null이면 반 공통) | 초안 |
| `assignment_status` | assignment_id, student_id, done, checked_at | 초안 |

## Phase 4: AI 피드백
| 테이블 | 주요 열 | 상태 |
|---|---|---|
| `feedback_drafts` | lesson_record_id, status(`no_memo`, `absent`, `draft`, `needs_fix`, `approved`), draft_strength, draft_improve, draft_comment, final_strength, final_improve, final_comment, issues(json), prompt_version, ai_run_id, approved_by, approved_at | 초안 |
| `ai_runs` | purpose(weekly, monthly, vlm), model, prompt_version, input_hash, input_tokens, output_tokens, cache_read_tokens, cache_write_tokens, cost_usd, status, error | 초안 |

## Phase 5: 리포트, 사진, 내보내기
| 테이블 | 주요 열 | 상태 |
|---|---|---|
| `media_assets` | branch_id, class_week_id, student_id(null이면 반 전체), kind(첨삭본, 활동지, 판서, 수업 장면, 기타), stage(초고, 첨삭, 고쳐 쓴 글, null), assignment_id, storage_key, width, height, has_face(bool), correction_notes(json, 첨삭 원문), uploaded_by, archived_at | 초안 |
| `report_media` | feedback_draft_id 또는 monthly_report_id, media_asset_id, included(bool), sort | 초안 |
| `share_links` | target_type(weekly, monthly), target_id, token_hash, expires_at, revoked_at | 초안 |
| `share_views` | share_link_id, viewed_at | 초안 |
| `export_batches` | class_week_id, kind(weekly, monthly), exported_by, exported_at, sent_marked_at | 초안 |
| `export_rows` | export_batch_id, student_id, share_link_id | 초안 |

## Phase 7: 월간
| 테이블 | 주요 열 | 상태 |
|---|---|---|
| `monthly_reports` | student_id, month, stats(json 스냅숏), draft_summary, draft_next, final_summary, final_next, best_media_id, status, ai_run_id, approved_by, approved_at | 초안 |

## 정해진 계산
- 어휘 성취도 % = `round(score / max_score * 100)`
- 과제 완료 = 그 주 `due_week_id`인 과제 중 done 수 / 전체
- 월간 어휘 평균 = 기록 있는 주의 성취도 평균 (결석 주 제외), 완료율 = 그 달 과제 done 합 / 전체 합
- 계산은 `src/server/analytics/`의 순수 함수로 두고 단위 테스트한다
