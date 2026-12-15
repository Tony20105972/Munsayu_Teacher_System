# Phase 2 멈춤 항목 답

- 퇴원생 정보 보관 기간: 기본값대로 무기한 보관(archived), 자동 삭제 없음 (2026-12-14 사용자 답)
- 작업 14 e2e 실패 원인: Supabase를 켜기 전에 띄운 dev 서버가 3000번 포트에 남아 있었고, Playwright가 reuseExistingServer로 그 서버를 재사용함(새로 뜬 Supabase/GoTrue를 못 봄). 서버를 끄고 재기동 후 auth.spec.ts --project=desktop 5개 통과 확인. 코드 문제 아님 (2026-12-15 사용자 답)
