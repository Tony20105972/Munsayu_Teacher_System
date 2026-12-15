# Phase 2 멈춤 항목 답

- 퇴원생 정보 보관 기간: 기본값대로 무기한 보관(archived), 자동 삭제 없음 (2026-12-14 사용자 답)
- 작업 14 e2e 실패 원인: Supabase를 켜기 전에 띄운 dev 서버가 3000번 포트에 남아 있었고, Playwright가 reuseExistingServer로 그 서버를 재사용함(새로 뜬 Supabase/GoTrue를 못 봄). 서버를 끄고 재기동 후 auth.spec.ts --project=desktop 5개 통과 확인. 코드 문제 아님 (2026-12-15 사용자 답)
- blocked 처리(두 세션 연속 완료 기록 없음 안전장치): 실제로는 작업 14 + spec-checker 지적사항까지 끝났고 verify:fast/e2e 통과 확인됨(커밋 cc24fd1). unblock 후 /phase-close 진행하기로 확인 (2026-12-15 사용자 답)
- phase-close 점검 에이전트(pii-auditor, spec-checker) 발견 3건(명단 양식/올리기 버튼 빠짐, 다른 반 404 e2e가 역할 차단만 증명, slot 미확정 구간 원본 일시 저장) 모두 지금 고치지 않고 백로그에 기록 후 닫기로 확인 (2026-12-15 사용자 답)

## 세션 20 종료 후 확인 (2026-12-15)
- 사용자: "이어서" 진행 승인. 보고서 작성 시 반영할 두 가지:
  1. 완료 기준 3(다른 반 학생 주소 404)은 '통과'로 적지 않는다. 강사용 학생 상세 주소가 없어 문구 그대로는 확인 대상이 없다고 적고, 대신 e2e(담당 반 6명만 보임)와 scope.test.ts의 assertStudent notFound로 확인했다고 적는다.
  2. backlog.md의 roster_imports preview PII 정리 2건 라벨을 [이후] → [운영 전, Phase 5 배포 전]으로 바꾼다. 보고서 '남은 문제'에도 이 라벨로 적는다.
