# 0012. 강사도 지점 선택을 필수로 되돌림

- 상태: 확정 (2026-12-16, 사용자 결정)
- 대체: 0011

## 배경

0011에서 `staff_branch_required` CHECK를 `branch_manager`만 지점 필수로 완화하고, `teacher`는 지점 없이 초대할 수 있게 했다. 그런데 실제 환경에서는 DB 제약이 마이그레이션 0000의 원래 형태(`role = 'hq_admin' or branch_id is not null`, hq_admin을 뺀 모두에게 지점 필수)로 남아 있었고, 앱 코드(`schema/org.ts`, `inviteStaff`)만 `branch_manager`만 필수인 것으로 바뀌어 있었다. 그 결과 지점 없이 강사를 초대하면 DB가 CHECK 위반으로 거부하고, 그 Postgres 원문 오류 메시지가 그대로 화면에 노출됐다.

## 결정

- `schema/org.ts`의 CHECK를 마이그레이션 0000과 같은 `role = 'hq_admin' or branch_id is not null`로 되돌린다. 기존 마이그레이션 파일(`drizzle/0005_clammy_terrax.sql` 포함)은 고치지 않는다
- `inviteStaff`의 "지점을 선택하세요" 검증을 `role !== 'hq_admin'`(branch_manager, teacher 모두)으로 되돌린다
- `Scope`의 `teacher` 종류, `scopeFor`, `branchCondition`도 0011 이전 형태로 되돌린다(`branchId`는 항상 `string`)
- `/admin/staff` 초대 화면: `teacher`/`branch_manager`를 고를 때 지점 선택을 HTML `required`로 강제한다. 등록된 지점이 하나도 없으면 선택 상자 대신 "먼저 지점을 만들어 주세요" 안내를 보여 준다
- 혹시 검증을 뚫고 DB까지 간 CHECK 위반은 `PostgresError.constraint_name`으로 잡아 "지점을 선택하세요." 같은 사람이 읽을 문장으로 바꾼다(`admin/staff/actions.ts`). SQL 원문이 화면에 그대로 나가지 않는다

## 결과

- 지점 미배정 강사 초대 기능은 없어진다. 강사를 등록하려면 지점이 먼저 있어야 한다
- 0011에서 추가했던 `scope.test.ts`의 null-branchId 테스트는 제거하고, `org/actions.test.ts`에 "본사도 지점 없이 강사를 초대하지 못한다" 테스트를 추가했다

## 다시 볼 때

"초대는 먼저, 지점 배정은 나중에"가 다시 필요해지면, 이번에는 스키마 변경과 실제 DB에 적용된 마이그레이션 상태를 배포 전에 반드시 맞춰보고 진행한다(스테이징에 먼저 적용해 확인).
