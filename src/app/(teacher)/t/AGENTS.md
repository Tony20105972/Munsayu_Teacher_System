# src/app/(teacher)/t: 강사 화면

사양은 `docs/spec/teacher-screens.md`, 시안은 `docs/design/mockups/COSMO_강사페이지_시안.html` (화면 8개).

## 규칙

- 라우트: `/t`(홈), `/t/students`, `/t/record/[weekId]`, `/t/homework`, `/t/photos`, `/t/review/[weekId]`, `/t/send/[weekId]`, `/t/monthly/[month]`, 미리보기 `/t/preview/weekly/[draftId]`, `/t/preview/monthly/[reportId]`, 글 모음 `/t/students/[id]/portfolio`
- 모든 페이지는 서버에서 `requireRole('teacher' | ...)`와 `scopeFor(user)`로 담당 반만 읽는다. 다른 반 ID로 직접 들어오면 404
- 입력은 Server Action + Zod. 자동 저장은 입력 멈춘 뒤 600ms, 저장 상태를 상단에 표시
- 휴대폰에서 사진 촬영(`capture="environment"`)과 수업 기록 입력이 되어야 한다. 390px에서 가로 스크롤 없이
- 학생 이름은 화면에 보이지만, AI로 가는 요청과 로그에는 넣지 않는다
- 버튼 문구, 안내 문장은 시안을 따른다. 바꾸면 이유를 진행표에 적는다
