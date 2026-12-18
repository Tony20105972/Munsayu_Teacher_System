---
name: qa-write
description: 점검 시나리오(tests/qa/S0N-*.spec.ts)를 단계 테스트로 새로 쓰거나 고칠 때. 한 단계만 다시 돌릴 수 있게 앞 단계 값을 남기고, 선택자를 처음부터 맞게 써서 "테스트가 틀린 실패"로 시간을 쓰지 않게 한다. /qa 루프의 쓰기 단계.
---
# 시나리오 쓰기 (단계 테스트)

본보기: `tests/qa/S01-new-semester.spec.ts`. 도우미: `tests/qa/helpers/steps.ts`(scenarioState, loginAs, saveLogin, hydrated), `measure.ts`(timed, measure), `rehearsal.ts`(uniq, saveArtifact).

1. 시나리오 줄 하나만 읽는다: `qa.mjs show S`의 해당 항목과 설계 4절의 그 시나리오 메모
2. 단계로 나눈다. 한 단계 = 한 사람이 화면 한두 개에서 하는 일, 1분 안. 제목 `QA-S0N [k/n] 누가: 무엇`
3. 지나갈 화면마다 `pnpm qa:snap <경로> <계정>` (계정: qa-hq, qa-manager, qa-teacher, qa-teacher2, qa-empty, anon). 나온 역할과 이름 그대로 쓴다. 앱 소스를 열어 선택자를 찾지 않는다. 아직 배포 안 된 화면은 `QA_BASE_URL=http://localhost:3100 pnpm qa:snap …`
4. 뼈대
   ```ts
   test.describe.serial("QA-S0N 이름 @mobile", () => {      // @mobile: 390px에서도 (필요할 때만)
     test("QA-S0N [1/n] 본사: …", async ({ page }, testInfo) => {
       const s = scenarioState("S0N", testInfo).reset({ className: uniq("점검반") });
       await loginAs(page, "qa-hq@cosmo.test", "/admin");
       await timed(page, testInfo, "라벨", () => page.goto("/admin/…"));
       await hydrated(page);
       …
       scenarioState("S0N", testInfo).save({ classId });     // 뒤 단계가 쓸 값
     });
     test("QA-S0N [2/n] 강사: …", async ({ page }, testInfo) => {
       const s = scenarioState("S0N", testInfo).need("classId"); // 없으면 건너뜀
       …
     });
   });
   ```
5. 규칙
   - **만든 것은 목록을 훑지 않고 주소(ID)나 검색으로 찾아간다.** 반복 실행으로 목록이 길어진다. ID는 화면 주소에서 읽거나 점검 DB에서 이름으로 찾아 `save`. 목록에 보이는지는 `expect.soft`로만
   - 저장한 뒤에는 다시 열어(`page.reload()` 또는 주소로) 값이 남았는지 본다. 저장 뒤 어느 화면으로 가는지는 `qa:snap`이나 첫 `qa:try`로 확인하고 짐작하지 않는다
   - 선택자: `getByRole(역할, { name })`, `getByLabel`. 같은 이름이 둘이면 `exact: true`나 영역 안으로 좁힌다. 이름 없는 `button[type=submit]`, CSS 클래스, n번째 요소 금지 (BUG-004)
   - **기다림: `waitForTimeout` 금지** (CI의 doc-check가 막음). 폼은 `hydrated(page)`, 나머지는 `expect` 자동 대기, 이동은 `waitForURL`
   - 입력칸이 필수인지(빈 학년 등)는 `qa:snap`의 입력칸 목록을 보고 채운다
   - 로그인: `loginAs`(저장한 로그인 다시 씀). 첫 로그인 자체를 보는 단계만 `loginAsQa` 후 `saveLogin`
   - 이름은 `uniq()`로 실행마다 다르게. 시드 데이터를 고치거나 지우지 않는다
   - 결과물은 `saveArtifact("S0N", "파일명", 내용)`. 가짜 번호는 `010-0000-00xx`만
6. 쓴 단계마다 바로 `pnpm qa:try "QA-S0N \[k/"`로 맥에서 돌려 테스트 자체의 오류를 거른다. 다 쓴 뒤 한꺼번에 돌리지 않는다
