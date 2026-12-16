# 0010. 쓰기는 역할과 상관없이 담당 반만

- 상태: 확정 (2026-12-16, 사용자 결정)

## 배경

scope-auditor가 지적(2026-12-16): `/t/record`, `/t/homework`, `/t/students`의 쓰기 액션이 `requireStaff`만 거쳐, 지점장·본사 계정도 자기 담당이 아닌 반의 수업 기록·점수·과제를 그대로 쓸 수 있었다. `docs/spec/teacher-screens.md` 권한 절은 지점장에게 "보기 + 내보내기/발송"만 주고 편집 권한은 주지 않았으므로 문서와 구현이 달랐다(`docs/plan/backlog.md`에 결정 필요 항목으로 쌓여 있던 것).

보기(scope)는 역할별로 범위가 다른 게 맞다(지점장은 자기 지점 전체를 봐야 발송 가능 여부를 판단할 수 있다). 하지만 쓰기는 "보인다"와 "고칠 수 있다"가 같을 필요가 없다.

## 결정

- 보기(`scopeFor`, `scopeCondition`류)는 그대로 둔다
- 쓰기는 역할과 상관없이 **그 반 담당으로 `staff_class_assignments`에 있어야** 통과한다. `assertClass`처럼 scope 종류로 분기하지 않고, `staff_class_assignments`에 `(staffId, classId)` 행이 있는지만 본다 (`src/server/auth/scope.ts`의 `assertCanWriteClass`)
- hq_admin도 예외 없음. 본사가 수업 기록을 직접 고치려면 자신을 그 반 담당으로 등록해야 한다
- 수업 기록, 점수, 과제 쓰기 함수(`saveRecord`, `setScore`, `createAssignment`, `updateAssignment`, `archiveAssignment`, `toggleStatus`, `ensureWeek`, `updateWeekInfo`, `ensureAssessment`)에서 기존 `assertClass`와 함께(또는 대신) 호출한다
- Phase 4 피드백 승인도 같은 기준을 따른다

## 결과

- `docs/plan/backlog.md`의 권한 모델 결정 필요 항목을 지운다
- `docs/spec/teacher-screens.md` 권한 절에 이 규칙을 적는다
- 기존 단위 테스트는 `teacher` scope의 `classIds`만으로 통과했는데, 이제 `staff_class_assignments`에 실제 행이 있어야 하므로 테스트 fixture에 해당 행을 추가했다

## 다시 볼 때

지점장이 운영상 자기 지점 모든 반을 편집해야 하는 일이 잦아지면, 지점장 역할에 한해 지점 전체 쓰기를 허용하는 예외를 다시 검토한다. 지금은 "담당 지정"이라는 명시적 행위 없이 쓰기 권한이 생기는 걸 막는 쪽을 택했다.
