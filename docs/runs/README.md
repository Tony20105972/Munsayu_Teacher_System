# 실행 상태

- `current`: 진행 중인 Phase 번호
- `phase-N/state.md`: 작업 목록과 완료 커밋, 지금 하던 일, 막힌 것, 세션 기록. `node scripts/agent/state.mjs`로만 고친다
- `phase-N/answers.md`: 설계의 **멈춤** 항목에 대한 사용자 답

세션이 끊겨도(컨텍스트 한도, 시간) 새 세션이 이 파일로 이어받는다. CI 변경 감시가 진행 상황을 PR 댓글에 함께 보여 준다.
