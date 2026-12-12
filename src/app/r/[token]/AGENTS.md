# src/app/r/[token]: 학부모 리포트 페이지

로그인 없이 토큰 링크로 여는 주간, 월간 리포트. 사양은 `docs/spec/report-screens.md`, 시안은 `docs/design/mockups/COSMO_주간리포트_시안.html`, `COSMO_월간리포트_시안.html`, `COSMO_월간리포트_A4_시안.pdf`.

## 규칙
- 서버 컴포넌트로 완성된 HTML을 보낸다. 클라이언트 JS는 탭, 확대 보기, 인쇄 버튼만
- 토큰은 32바이트 무작위, DB에는 해시만 저장. 만료, 취소된 토큰은 안내 화면
- `robots: noindex, nofollow`, `Cache-Control: private, no-store`
- 링크 미리보기(`og:*`)에 학생 이름, 점수, 사진을 넣지 않는다. 제목은 "문해와 사유 학습 리포트"
- `approved` 상태 피드백만 읽는다. 사진은 강사가 리포트에 넣기로 체크한 것만, 짧은 만료의 서명 URL로
- 구역 순서와 표시 조건은 `config/cosmo/report-sections.json`을 따른다. 빈 값이면 구역을 숨기거나 사양의 빈 값 문구를 쓴다
- 휴대폰 390px 기준 한 열, 최대 너비 480px. 월간은 `@media print`로 A4 2쪽 (1쪽 요약, 2쪽 글쓰기 포트폴리오)
- 확인 환경: 카카오톡 인앱 브라우저, 삼성 인터넷, 아이폰 사파리, 안드로이드 크롬
- 바꾼 뒤 `/ui-check`로 시안과 나란히 비교한다
