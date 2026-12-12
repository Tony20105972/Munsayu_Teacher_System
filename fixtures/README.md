# fixtures: 가짜 데이터만

- 실제 학생, 보호자 정보를 넣지 않는다. 이름은 가짜, 전화번호는 `010-0000-00xx`만 (`tests/guards/fake-data-only.test.ts`가 검사)
- `classday/classday-courses.sample.xlsx`: 클래스데이 '과정 현황' 열 그대로, 가짜 반 4개 + 반이 아닌 행 3개
- `classday/classday-roster-sat-10_00-13_00.sample.xlsx`: 클래스데이 '학생명부' 열 그대로, 토 10:00~13:00 과정, 가짜 8명(퇴반 1). 파일 이름의 시간대 규칙도 실제와 같음
- `classday/classday-recipients-weekly.sample.xlsx`: 클래스데이 'SMS 수신자' 양식에 주간 리포트 v2 열(문자 + 나눈 변수 10개)을 채운 내보내기 예시, 가짜 3명(형제 1쌍은 같은 번호)
- `guard-student-record.json`: 개인정보 가드 테스트 전용 (Phase 9에서 실제 타입에 맞게 고침)
- 사진이 필요하면 `docs/design/mockups`의 샘플 이미지 생성 방식처럼 만든 가짜 원고 이미지를 쓴다
