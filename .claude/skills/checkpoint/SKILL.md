---
name: checkpoint
description: 컨텍스트 마무리 구간이나 정지 안내가 오거나 세션을 끝내야 할 때 진행 상황을 상태 파일에 저장하고 세션을 끝낸다. 훅 메시지에 "컨텍스트"가 나오면 쓴다.
---
# 체크포인트

1. 진행 중 작업: 테스트가 통과하면 정상 커밋. 아니면 `wip(<모듈>): <무엇까지>` 커밋 (stash 쓰지 않음)
2. `node scripts/agent/state.mjs note "<다음 세션이 알아야 할 것 한두 줄: 어디까지, 다음 할 일, 주의>"`
3. `node scripts/agent/state.mjs session-end "한도"` (또는 "진척 없음", "막힘", "작업 완료"). 세션의 커밋 수와 시작→끝 토큰이 자동으로 기록된다
4. `git add -A && git commit -m "chore(phase-N): 체크포인트" && git push`
5. 사용자에게 한 줄: "체크포인트 저장. `/clear` 후 `이어서`." 그리고 더 작업하지 않는다 (session-end 뒤에는 훅이 이 대화에서 커밋, 푸시 말고는 막는다)
