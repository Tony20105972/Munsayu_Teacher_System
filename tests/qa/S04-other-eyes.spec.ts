import postgres from "postgres";
import { expect, test } from "@playwright/test";
import { qaBypassHeaders, qaEnv } from "../../scripts/qa/env.mjs";
import { loginAs, scenarioState } from "./helpers/steps";
import { loginAsQa } from "./helpers/login";
import { timed } from "./helpers/measure";

const TEACHER1 = "qa-teacher@cosmo.test"; // class1, 점검반1 독해반
const TEACHER2 = "qa-teacher2@cosmo.test"; // class2, 점검반2 논리반
const MANAGER_OTHER = "qa-manager2@cosmo.test"; // 점검 지점2, 학생 없음
const INACTIVE = "qa-teacher-inactive@cosmo.test";
const TOGGLE = "qa-teacher-toggle@cosmo.test";

const CLASS1_NAME = "점검반1 독해반";
const TEACHER1_NAME = "점검 강사1";
const TEACHER2_NAME = "점검 강사2";
const OWN_BRANCH_NAME = "점검 지점";
const OTHER_MANAGER_NAME = "점검 지점장"; // qa-manager(점검 지점)의 이름. qa-manager2는 "…(다른 지점)"이라 exact 비교로 안 겹친다

// QA-S04 남의 눈으로. 덮음: B01~B03, B05~B07, F06 (B04 서버 액션 직접 호출 가드는 백로그).
// S02 상태에 의존하지 않고 1단계에서 자기 데이터(점검반1의 주차)를 직접 만든다
// (S02/S03과 fullyParallel로 같이 돌면 상태 파일을 공유하는 레이스가 생긴다).
test.describe.serial("QA-S04 남의 눈으로", () => {
  test("QA-S04 [1/7] 강사: 자기 반에 이번 주 주차를 만든다", async ({
    page,
  }, testInfo) => {
    const state = scenarioState("S04", testInfo);
    state.reset({});
    await loginAs(page, TEACHER1, "/t");
    await timed(page, testInfo, "수업 기록", async () => {
      await page.goto("/t/record");
      await page.waitForURL(/\/t\/record\/[0-9a-f-]{36}$/);
    });
    const weekId = new URL(page.url()).pathname.split("/").pop()!;
    state.save({ weekId });
  });

  test("QA-S04 [2/7] 강사2: 다른 반 주차의 수업기록/피드백/내보내기 주소로 직접 들어가면 모두 404", async ({
    page,
  }, testInfo) => {
    const { weekId } = scenarioState("S04", testInfo).need("weekId");
    await loginAs(page, TEACHER2, "/t");

    for (const url of [
      `/t/record/${weekId}`,
      `/t/review/${weekId}`,
      `/t/send/${weekId}`,
    ]) {
      await page.goto(url);
      // notFound()가 스트리밍 응답으로 렌더되어 HTTP 상태는 200으로 남고(Next.js 동작,
      // 제품 결함 아님) 404 화면(기본 not-found)만 뜬다. 화면 내용으로 확인한다
      await expect
        .soft(page.getByRole("heading", { name: "404" }), `${url} 404`)
        .toBeVisible();
      // F06: 막힌 화면에 다른 반 이름이 나오지 않는다
      await expect
        .soft(page.getByText(CLASS1_NAME, { exact: true }))
        .toHaveCount(0);
    }
  });

  test("QA-S04 [3/7] 로그인 안 한 사람: 강사, 관리자 주소로 들어가면 로그인 화면으로 간다", async ({
    browser,
  }) => {
    const anonContext = await browser.newContext({
      baseURL: qaEnv.baseUrl,
      extraHTTPHeaders: qaBypassHeaders(),
    });
    const page = await anonContext.newPage();
    await page.goto("/t");
    expect(new URL(page.url()).pathname).toBe("/login");
    await page.goto("/admin");
    expect(new URL(page.url()).pathname).toBe("/login");
    await anonContext.close();
  });

  test("QA-S04 [4/7] 강사: 관리자 주소로 들어가면 404", async ({ page }) => {
    await loginAs(page, TEACHER1, "/t");
    await page.goto("/admin");
    await expect(page.getByText("페이지를 찾을 수 없습니다.")).toBeVisible();
  });

  test("QA-S04 [5/7] 지점장(다른 지점): 관리자 화면에 점검 지점 이름, 강사 이름이 보이지 않는다", async ({
    page,
  }) => {
    await loginAs(page, MANAGER_OTHER, "/admin");

    await page.goto("/admin/classes");
    await expect(page.getByText(OWN_BRANCH_NAME, { exact: true })).toHaveCount(
      0,
    );

    await page.goto("/admin/staff");
    await expect(page.getByText(TEACHER1_NAME, { exact: true })).toHaveCount(0);
    await expect(page.getByText(TEACHER2_NAME, { exact: true })).toHaveCount(0);
    await expect(
      page.getByText(OTHER_MANAGER_NAME, { exact: true }),
    ).toHaveCount(0);
  });

  test("QA-S04 [6/7] 비활성 계정과 명단에 없는 이메일로 로그인하면 같은 안내가 나온다", async ({
    page,
  }, testInfo) => {
    testInfo.setTimeout(60_000); // loginAsQa가 error=inactive를 일시 오류로 보고 최대 3번 재시도한다
    await loginAsQa(page, INACTIVE);
    expect(new URL(page.url()).pathname + new URL(page.url()).search).toBe(
      "/login?error=inactive",
    );
    await expect(
      page.getByText("로그인할 수 없는 계정입니다. 관리자에게 문의해 주세요."),
    ).toBeVisible();

    const unknownEmail = `qa-unknown-${testInfo.testId}@cosmo.test`;
    await loginAsQa(page, unknownEmail);
    expect(new URL(page.url()).pathname + new URL(page.url()).search).toBe(
      "/login?error=inactive",
    );
    await expect(
      page.getByText("로그인할 수 없는 계정입니다. 관리자에게 문의해 주세요."),
    ).toBeVisible();
  });

  test("QA-S04 [7/7] 로그인한 뒤 비활성화된 계정은 다음 요청에서 끊긴다", async ({
    page,
  }) => {
    const sql = postgres(qaEnv.databaseUrl!, { prepare: false });
    try {
      // 이전 실행이 끝에서 비활성으로 남겨 뒀을 수 있어, 로그인 전에 먼저 되살린다
      await sql`update app.staff set active = true where email = ${TOGGLE}`;

      await loginAsQa(page, TOGGLE);
      await page.goto("/t");
      expect(new URL(page.url()).pathname).not.toBe("/login");

      await sql`update app.staff set active = false where email = ${TOGGLE}`;

      await page.goto("/t");
      expect(new URL(page.url()).pathname).toBe("/login");
    } finally {
      await sql`update app.staff set active = true where email = ${TOGGLE}`;
      await sql.end();
    }
  });
});
