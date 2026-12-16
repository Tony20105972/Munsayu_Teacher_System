# 0011. 강사는 지점 미배정 상태로 초대할 수 있다

- 상태: 대체됨: 0012 (2026-12-16). 실제 환경에서 CHECK 제약과 앱 검증이 어긋나 DB 오류로 나타나 되돌렸다

## 배경

`staff` 테이블은 `role = 'hq_admin' or branch_id is not null` CHECK로, hq_admin을 뺀 모든 역할이 지점을 가지도록 강제했다(Phase 1 설계, `docs/plan/phases/phase-1-auth.md`). 그래서 `/admin/staff`에서 강사를 초대할 때도 지점을 고르지 않으면 "지점을 선택하세요" 오류가 났다.

실제로는 강사를 먼저 등록해 두고 지점(과 반) 배정은 나중에 하고 싶은 경우가 있다.

## 결정

- `staff_branch_required` CHECK를 `role != 'branch_manager' or branch_id is not null`로 완화한다. **`branch_manager`는 여전히 지점이 필수**, `teacher`는 지점 없이 둘 수 있다
- `Scope`의 `teacher` 종류는 `branchId: string | null`을 가진다. 지점 미배정 강사의 scope는 `classIds`가 항상 빈 배열이라 `classCondition`/`studentCondition`에서 이미 아무 것도 못 본다. `branchCondition`에만 `branchId === null`이면 `sql\`false\`` 를 반환하는 분기를 추가했다
- `inviteStaff`의 "지점을 선택하세요" 검증은 `role === 'branch_manager'`일 때만 적용한다

## 결과

- 지점 미배정 강사는 로그인은 되지만 반/학생이 전혀 보이지 않는다(배정 전까지 빈 화면)
- 지점이나 반 배정 화면은 이 결정에 포함하지 않았다. 지금은 `changeRole`, `assignTeachers` 모두 branchId 변경을 지원하지 않으므로, 지점 미배정 강사를 반에 배정하려면 별도 기능이 필요하다

## 다시 볼 때

지점 배정 전 강사가 실제로 쓰이기 시작하면(초대만 하고 끝나는 게 아니라 나중에 지점을 지정하는 흐름이 생기면), `/admin/staff/[id]`에 지점 변경 액션을 추가해야 한다. 지금은 범위 밖으로 남겨 둔다.
