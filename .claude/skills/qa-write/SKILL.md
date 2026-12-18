---
name: qa-write
description: 점검 시나리오(tests/qa/S0N-*.spec.ts)를 새로 쓰거나 고칠 때. 선택자를 처음부터 맞게 써서 "테스트가 틀린 실패"로 세션을 쓰지 않게 한다. /qa 루프의 1단계.
---
# 시나리오 쓰기

1. 시나리오 줄 하나만 읽는다: `node scripts/agent/qa.mjs show S`의 해당 항목과 설계 4절의 그 시나리오 메모. 덮는 레거시 항목 문서는 읽지 않는다
2. 지나갈 화면마다 `pnpm qa:snap <경로> <계정>` (계정: qa-hq, qa-manager, qa-teacher, qa-teacher2, qa-empty, anon). 나온 역할과 이름 그대로 쓴다. 앱 소스를 열어 선택자를 찾지 않는다. 맥에서 아직 배포 안 된 화면은 `QA_BASE_URL=http://localhost:3100 pnpm qa:snap …` (`pnpm qa:dev`를 띄운 상태)
3. 뼈대:
   ```ts
   import { test, expect } from "@playwright/test";
   import { loginAsQa } from "./helpers/login";
   import { timed, measure } from "./helpers/measure";
   import { uniq, saveArtifact } from "./helpers/rehearsal";
   test("QA-S0N 이름 @mobile", async ({ page }, testInfo) => {   // 휴대폰 폭도 볼 시나리오만 @mobile
     await test.step("단계 이름", async () => { … expect.soft(…).… });
   });
   ```
4. 규칙
   - 선택자: `getByRole(역할, { name })`, `getByLabel`. 이름 없는 `button[type=submit]`, CSS 클래스, n번째 요소 금지 (BUG-004)
   - 기다림: `expect(…).toBeVisible()` 같은 자동 대기. `waitForTimeout` 금지
   - 데이터: 새로 만드는 반, 학생, 지점 이름은 `uniq("점검반")`처럼 실행마다 다르게. 시드 데이터를 고치거나 지우지 않는다. 그러면 다시 시드하지 않고 몇 번이든 다시 돌린다
   - 확인: 단계 안에서는 `expect.soft`로 끝까지 간다. 다음 단계가 불가능해지는 곳만 `expect`
   - 화면 이동: `timed(page, testInfo, "라벨", () => 클릭)`. 이동 없는 화면은 `measure(page, testInfo, "라벨")`
   - 결과물: 엑셀, 리포트, 문자 문구는 `saveArtifact("S02", "파일명", 내용)` (사람 확인 QA-H01)
   - 가짜 번호는 `010-0000-00xx`만
5. 처음 한 번은 맥에서 돌려 테스트 자체의 오류를 거른다: `pnpm qa:local -- -g "QA-S0N" --project=desktop` (앱 코드가 미리보기와 같으면 미리보기에 바로 `pnpm qa:e2e -- -g …`)
