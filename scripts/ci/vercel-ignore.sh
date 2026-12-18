#!/usr/bin/env bash
# Vercel Ignored Build Step (vercel.json ignoreCommand). 끝 코드 0 = 빌드 건너뜀, 1 = 빌드.
# 마지막 성공 배포(VERCEL_GIT_PREVIOUS_SHA) 이후 앱 경로가 안 바뀌었으면 건너뛴다. 앱 경로는 scripts/agent/lib.mjs의 APP_PATHS와 같아야 한다.
# 건너뛴 배포는 '성공 배포'로 치지 않아 PREVIOUS_SHA가 점점 오래되고, Vercel의 얕은 클론에 없으면 git diff가
# 'bad object'(128)로 끝나 배포가 실패로 찍혔다 (2026-12-18). 없으면 가져오고, 그래도 안 되면 빌드한다(안전한 쪽).
P="$VERCEL_GIT_PREVIOUS_SHA"
[ -n "$P" ] || exit 1
git cat-file -e "$P^{commit}" 2>/dev/null || git fetch -q --depth=500 origin "$P" 2>/dev/null || exit 1
git diff --quiet "$P" HEAD -- src config public drizzle next.config.ts package.json pnpm-lock.yaml vercel.json tsconfig.json && exit 0
exit 1
