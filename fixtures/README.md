# fixtures: 가짜 데이터만

- 실제 학생, 보호자 정보를 넣지 않는다. 이름은 가짜, 전화번호는 `010-0000-00xx`만 (`tests/guards/fake-data-only.test.ts`가 검사)
- `roster.sample.csv`: 클래스데이 명단 형식 가짜 6명 (Phase 2 가져오기 테스트, `pnpm db:seed`)
- `guard-student-record.json`: 개인정보 가드 테스트 전용 (Phase 4에서 실제 타입에 맞게 고침)
- 사진이 필요하면 `docs/design/mockups`의 샘플 이미지 생성 방식처럼 만든 가짜 원고 이미지를 쓴다
