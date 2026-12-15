# Phase 2: 학생, 반 관리 (3일)

## 목표

반과 학생, 보호자를 관리하고 클래스데이 엑셀(과정 현황, 학생명부)로 한 번에 올린다. 강사는 자기 반 학생만 본다.

**먼저 읽기:** `docs/spec/classday-formats.md` 1, 2절 (실제 클래스데이 열 구성과 변환 규칙)

## 하지 않는 것

학생 상세 서랍의 어휘 그래프, 글 모음, 보낸 리포트 (각각 Phase 3, 5에서 구역 추가). 스펙트럼 연결 (Phase 7).

## 1. 테이블 (`src/server/db/schema/roster.ts`)

```ts
classes:  id, branch_id → branches, name text not null, grade text not null ('초5' 등),
          weekday smallint not null (0=일 ~ 6=토), start_time time, end_time time,
          track text not null check in ('독해반','논리반'), classday_label text null,  -- 클래스데이 출석반 원문
          active boolean default true,
          archived_at timestamptz null, created_at, updated_at
          unique (branch_id, classday_label)

staff_class_assignments: staff_id → staff, class_id → classes, primary key (staff_id, class_id)

students: id, branch_id → branches, name text not null  -- PII
          given_name text not null  -- PII, 호칭용
          grade text not null, school text null  -- PII
          status text not null default 'enrolled' check in ('enrolled','paused','left'),
          spectrum_student_id text null, archived_at, created_at, updated_at
          index (branch_id, name)

enrollments: id, student_id → students, class_id → classes, start_date date not null, end_date date null
             unique (student_id, class_id) where end_date is null

guardians: id, student_id → students, name text null  -- PII, 클래스데이 명부에 없음
           relation text null ('모','부','기타'), phone text not null  -- PII, 숫자만 '01000000001'
           is_primary boolean default false, active boolean default true, created_at, updated_at

roster_imports: id, branch_id, kind text check in ('courses','roster'), created_by → staff, file_name text,
                course_slot jsonb null,  -- 학생명부의 시간대 { day, start, end }
                mapping jsonb,
                rows jsonb null  -- PII, 반영하면 null로 지움
                summary jsonb (추가/변경/그대로/오류 개수), status text check in ('preview','applied','cancelled'),
                created_at, applied_at
```

- 화면 표시: status `enrolled` 재원, `paused` 휴원, `left` 퇴원
- 마이그레이션 `0002_roster` + down

## 2. scope 채우기 (`src/server/auth/scope.ts` 수정)

- teacher: `classIds` = `staff_class_assignments`의 활성 반
- `classCondition(scope, classIdColumn)`: all → true / branch → `classIdColumn in (select id from classes where branch_id = ?)` / teacher → `inArray`
- `studentCondition(scope, studentIdColumn)`: teacher는 담당 반에 **현재 수강 중**인 학생만, branch는 같은 지점 학생
- `assertClass(scope, classId)`, `assertStudent(scope, studentId)`: 범위 밖이면 `notFound()`. 이후 Phase의 모든 쓰기 함수가 첫 줄에서 부른다

## 3. 순수 함수 (`src/lib/`)

| 파일             | 함수                                                                                                                                     |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `korean-name.ts` | `splitGivenName(name)`: 두 글자 성(남궁, 황보, 제갈, 선우, 서문, 독고, 사공)은 두 글자를 성으로, 나머지는 첫 글자. 결과가 비면 이름 전체 |
| `phone.ts`       | `normalizePhone(s)` 숫자만, 010으로 시작하는 10~11자리 아니면 null / `maskPhone('01012345678')` → `010-12**-**78` / `formatPhone`        |

## 4. 서버 모듈 (`src/server/roster/`)

| 함수                                                                               | 권한, 동작                                                       |
| ---------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| `listClasses(scope)`                                                               | scope 안의 반                                                    |
| `createClass`, `updateClass`, `archiveClass`                                       | hq_admin, branch_manager(자기 지점)                              |
| `assignTeachers(scope, classId, staffIds)`                                         | 같은 지점 teacher만 지정 가능                                    |
| `listStudents(scope, { classId?, status? })`                                       | 표에 필요한 열만. 연락처는 `maskPhone`된 값                      |
| `getStudent(scope, id)`                                                            | 범위 밖이면 null → 화면에서 404                                  |
| `updateStudent(scope, id, input)`                                                  | given_name, grade, school, status. hq, branch_manager            |
| `upsertGuardian`, `moveEnrollment(scope, studentId, fromClassId, toClassId, date)` | hq, branch_manager                                               |
| `exportRoster(scope, classId?)`                                                    | xlsx 버퍼 (학생명, 학년, 학교, 반, 상태, 보호자명, 관계, 휴대폰) |

- 변경은 모두 audit: `class.create`, `class.update`, `class.assign`, `student.update`, `guardian.upsert`, `enrollment.move`, `roster.import_apply`

### 클래스데이 가져오기 (`src/server/roster/import/`)

열 이름, 상태 변환, 패턴은 모두 `config.classdayImport` (`config/cosmo/classday-import.json`). 코드에 열 이름을 쓰지 않는다.

| 파일         | 내용                                                                                                                                                                                                                                                                                                                                                                                     |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `parse.ts`   | `parseSheet(buffer, { sheet, headerRow })` → `{ headers, rows }`. 빈 줄 제거, 앞뒤 공백 제거. 머리글이 config와 다르면 어떤 열이 없는지 알려 주는 오류                                                                                                                                                                                                                                   |
| `courses.ts` | `readCourses(parsed)`: 출석반이 빈 행 건너뜀 → 출석반을 `attendanceClassPattern`으로 나눠 `{ name, weekday, startTime, endTime(과정명에서), grade, track, classdayLabel }` / `classifyCourses(existing, items)` → 추가, 변경, 그대로 / `applyCourses(scope, importId)`                                                                                                                   |
| `slot.ts`    | `slotFromFileName(fileName)`: `토요일10_0013_00_…` → `{ day: '토', start: '10:00', end: '13:00' }`. 못 읽으면 null (화면에서 과정 선택)                                                                                                                                                                                                                                                  |
| `roster.ts`  | `readRoster(parsed, slot)`: 상태 변환(`statusMap`, 모르는 값은 오류), **`ignoreColumns`(메모 포함)는 읽지 않음**, 반 열쇠 = `기본 출석반 + ' ' + 요일 + ' ' + 시작 시간` / `classifyRoster(existing, rows, classesByLabel)` → 행마다 `{ kind: 'add' \| 'update' \| 'same' \| 'error' }`. **같은 학생: 같은 지점 + 이름 + 보호자 HP.** 오류: 이름 없음, 휴대폰 형식, 없는 반, 모르는 상태 |
| `apply.ts`   | `applyRoster(scope, importId)`: 학생, 주 보호자(이름 비움), 수강 추가와 변경. 퇴반은 `end_date`와 status left. **파일에 없는 학생은 건드리지 않는다.** 끝나면 `rows`를 null로                                                                                                                                                                                                            |

- Server Actions: `startImport(formData, kind)` → parse, read, classify, 저장 → 미리보기 / `setCourseSlot(importId, slot)` (학생명부 시간대를 못 읽었을 때) / `applyImport(importId)` / `cancelImport(importId)`
- 순서: **과정 현황 먼저**(반이 있어야 학생을 반에 넣을 수 있음), 그다음 과정별 학생명부

## 5. 화면

| 라우트                                 | 권한               | 내용                                                                                                                                                                                                                                   |
| -------------------------------------- | ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/t/students`                          | 모든 직원 (scope)  | 시안 '반과 학생' 표: 학생, 보호자 연락처(가림), 상태. 어휘, 과제, 글 모음, 스펙트럼 열은 **이 Phase에서는 숨김**                                                                                                                       |
| `/t/students` 서랍                     | 같음               | 학생 기본 정보, 보호자, 수강 반. (그래프, 글 모음, 리포트는 이후 Phase)                                                                                                                                                                |
| `/admin/classes`                       | hq, branch_manager | 반 표, 추가, 수정, 담당 강사 지정                                                                                                                                                                                                      |
| `/admin/students`                      | hq, branch_manager | 학생 표(반, 상태 필터), 학생 수정(호칭용 이름 포함), 보호자, 반 이동                                                                                                                                                                   |
| `/admin/roster-import`                 | hq, branch_manager | 탭 2개: **반 가져오기**(과정 현황) / **학생 가져오기**(학생명부). 1 파일 올리기 → 2 (학생명부) 시간대 확인 → 3 미리보기(추가, 변경, 그대로, 오류 탭과 개수, 같은 반 이름 다른 표기 경고) → 4 반영. 오류 행이 있어도 나머지만 반영 가능 |
| `/admin/roster-export` (route handler) | hq, branch_manager | xlsx 내려받기                                                                                                                                                                                                                          |

- 강사 메뉴에 '반과 학생' 추가. 관리자 메뉴에 '반', '학생', '명단 올리기'
- 시안의 강사 화면 '엑셀로 명단 올리기' 버튼은 **지점장, 본사에게만** 보인다 (기본값, 정할 것 참고)
- 호칭용 이름 칸 옆에 미리보기: "민준이는 / 민준이가" (`withJosa`)

## 6. seed (`scripts/seed.ts`)

가짜 지점 '테스트지점', 직원 3명(`hq@example.com`, `manager@example.com`, `teacher@example.com`), `fixtures/classday/classday-courses.sample.xlsx`로 반 4개, `fixtures/classday/classday-roster-sat-10_00-13_00.sample.xlsx`로 학생 8명(수강중 7, 퇴반 1) 가져오기. 강사는 '예비6 논리반 토 10:00' 담당. 로컬 DB에서만 (`DATABASE_URL`이 localhost가 아니면 거부).

## 7. 테스트

| 테스트                                            | 확인                                                                                                        |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `src/lib/korean-name.test.ts`                     | 김민준→민준, 남궁민→민, 이솔→솔, 외자                                                                       |
| `src/lib/phone.test.ts`                           | 하이픈, 공백, 잘못된 번호, 가림                                                                             |
| `src/server/roster/import/courses.test.ts`        | 가짜 과정 현황: 출석반 없는 3행 건너뜀, 4개 반, 이름과 요일, 시간, 끝 시간, track (`예비6 독해` → 독해반)   |
| `src/server/roster/import/slot.test.ts`           | `토요일10_0013_00_학생명부_1.xlsx` → 토 10:00~13:00, 못 읽는 이름 → null                                    |
| `src/server/roster/import/roster.test.ts`         | 가짜 학생명부: 반 열쇠 조합, 퇴반 → left, 모르는 상태 오류, 메모 열을 읽지 않음, 머리글이 다르면 오류       |
| `src/server/roster/import/apply.test.ts` (PGlite) | 같은 파일 두 번 반영 → 두 번째는 모두 그대로, 파일에 없는 학생 유지, 퇴반 반영, rows가 null이 됨            |
| `src/server/auth/scope.test.ts` 추가              | 강사는 담당 반 학생만, 반을 옮긴 학생은 예전 반 강사에게 안 보임                                            |
| `tests/e2e/roster.spec.ts`                        | 지점장이 가짜 과정 현황, 학생명부 올리기 → 강사 로그인 → 담당 반 6명 보임, 다른 반 학생 주소로 들어가면 404 |

## 작업 순서

| #   | 작업                                                                                             | 확인                                                  |
| --- | ------------------------------------------------------------------------------------------------ | ----------------------------------------------------- |
| 1   | `/db-change`: classes, staff_class_assignments, students, enrollments, guardians, roster_imports | 적용, 되돌리기                                        |
| 2   | scope의 classIds, classCondition, studentCondition + 테스트                                      | `scope.test.ts`                                       |
| 3   | lib korean-name, phone + 테스트                                                                  | `pnpm test`                                           |
| 4   | roster 조회와 반, 학생, 보호자 액션 + audit                                                      | 단위 테스트                                           |
| 5   | import parse, courses, slot, roster + 테스트 (`config.classdayImport`)                           | `courses.test.ts`, `slot.test.ts`, `roster.test.ts`   |
| 6   | import apply(반, 학생) + 테스트                                                                  | `apply.test.ts`                                       |
| 7   | 관리자 화면 공통 준비(A)                                                                         | -                                                     |
| 8   | `queries.ts`에 추가한 쿼리 5개 테스트 (`queries.test.ts`)                                        | `pnpm verify:fast`                                    |
| 9   | `/admin/classes` (목록, 상세, 담당 강사 지정)                                                    | `/ui-check`                                           |
| 10  | `/admin/students`                                                                                | `/ui-check`                                           |
| 11  | `/admin/roster-export` + 관리자 메뉴(`nav.ts`)                                                   | `pnpm verify:fast`                                    |
| 12  | `/admin/roster-import`                                                                           | `/ui-check`                                           |
| 13  | 강사 '반과 학생' 표와 서랍                                                                       | `/ui-check` (시안 비교, 숨긴 열은 의도한 차이로 기록) |
| 14  | seed, e2e                                                                                        | `pnpm db:seed`, `pnpm test:e2e`                       |

## 완료 기준

- 가짜 과정 현황 → 반 4개, 가짜 학생명부 → 학생 8명이 미리보기 → 반영되고, 같은 파일을 다시 올리면 모두 '그대로'
- 이름에서 호칭용 이름이 자동으로 나뉘고 고칠 수 있음
- 강사가 다른 반 학생 주소로 들어가면 404

## 정할 것

| 항목                          | 기본값                                                             | 표시                                        |
| ----------------------------- | ------------------------------------------------------------------ | ------------------------------------------- |
| 같은 학생 판정 기준           | 지점 + 이름 + 주 보호자 휴대폰                                     | 기본값                                      |
| 강사가 명단을 올릴 수 있나    | 못 올림 (지점장, 본사만)                                           | 기본값                                      |
| 클래스데이 열 구성            | 2026-12-12 실제 파일로 확인 완료 (`docs/spec/classday-formats.md`) | 확정                                        |
| 메모 열(과정 메모, 학생 메모) | 가져오지 않음                                                      | 기본값                                      |
| 퇴원생 정보 보관 기간         | 보관(archived)만, 자동 삭제 없음                                   | **멈춤** (개인정보 보관 정책은 학원이 정함) |
