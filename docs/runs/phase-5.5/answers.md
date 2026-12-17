# Phase 5.5 멈춤 항목 답

## 미리보기 준비 완료 (2026-12-17)

사람이 준비를 끝냈다.

- Vercel 프로젝트 `munsayu-teacher-system-6g8o`의 Preview 환경에 Supabase 변수 3개(운영과 같은 값)와, 미리보기 전용 `APP_URL`/`REPORT_BASE_URL`을 넣었다
- Supabase Redirect URLs에 `https://*-kims-projects-15b8f64b.vercel.app/**` 등록
- 미리보기 보호(Vercel Authentication)는 꺼져 있어 자동화 우회 비밀값이 없다. `VERCEL_AUTOMATION_BYPASS_SECRET`이 비어 있으면 점검 스크립트와 Playwright 설정은 우회 머리글을 보내지 않는다
- 저장소 루트의 `.env.qa.local`(커밋되지 않음)에 `QA_BASE_URL`, `QA_DATABASE_URL`, `QA_SUPABASE_URL`, `QA_SUPABASE_SERVICE_ROLE_KEY`, `QA_PROJECT_REF`를 넣었다. 이 파일은 열거나 출력하지 않는다 — 스크립트와 Playwright 설정에서만 dotenv로 읽는다
- 미리보기 고정 주소(`QA_BASE_URL`과 같음): `https://munsayu-teacher-system-6g8o-git-p-8468fb-kims-projects-15b8f64b.vercel.app` (브랜치 이름이 길어 Vercel이 `git-p-8468fb`로 줄인 주소)
- 브랜치 `phase-5.5/qa`는 원격에 이미 있음 (main `317b9d1`과 같음). 새로 만들지 않고 fetch 후 전환해서 쓴다
- DB는 운영과 같은 Supabase 프로젝트를 쓴다 (운영 시작 전, 실제 학생 데이터 없음). 설계 문서 1절의 안전장치와 작업 9의 DB 비우기 절차를 그대로 지킨다
- Vercel에 같은 저장소로 연결된 중복 프로젝트(`munsayu-teacher-system`)가 있다. 그 프로젝트의 배포 실패는 무시하고, 확인 대상은 `6g8o`만이다
