# fixtures: 가짜 데이터만

- 실제 학생, 보호자 정보를 넣지 않는다. 이름은 가짜, 전화번호는 `010-0000-00xx`만 (`tests/guards/fake-data-only.test.ts`가 검사)
- `classday/classday-courses.sample.xlsx`: 클래스데이 '과정 현황' 열 그대로, 가짜 반 4개 + 반이 아닌 행 3개
- `classday/classday-roster-sat-10_00-13_00.sample.xlsx`: 클래스데이 '학생명부' 열 그대로, 토 10:00~13:00 과정, 가짜 8명(퇴반 1). 파일 이름의 시간대 규칙도 실제와 같음
- `guard-student-record.json`: 개인정보 가드 테스트 전용 (Phase 4에서 실제 타입에 맞게 고침)
- 사진이 필요하면 `docs/design/mockups`의 샘플 이미지 생성 방식처럼 만든 가짜 원고 이미지를 쓴다
