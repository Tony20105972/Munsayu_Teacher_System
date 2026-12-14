import { expect, test } from "@playwright/test";
import { loginAs, requestLoginLink } from "./helpers/login";
import { getLatestVerifyLink } from "./helpers/mailpit";
import { E2E_EMAILS, deactivateStaff } from "./helpers/seed";

// 메일 OTP는 같은 주소로 새 요청이 오면 이전 토큰이 무효가 된다.
// 이 파일의 테스트는 주소를 공유하므로 desktop 프로젝트에서 순서대로만 실행한다
// (mobile/데스크톱 동시 실행, 파일 내 병렬 실행 모두 피함).
test.describe.configure({ mode: "serial" });

test.beforeEach(({}, testInfo) => {
  test.skip(
    testInfo.project.name !== "desktop",
    "OTP 토큰을 공유하는 테스트라 한 프로젝트에서만 실행",
  );
});

test("강사로 로그인하면 강사 화면을 본다", async ({ page }) => {
  await loginAs(page, E2E_EMAILS.teacher);
  await expect(page).toHaveURL(/\/t$/);
  await expect(page.getByRole("link", { name: "홈" })).toBeVisible();
  await expect(page.getByText("담당 반이 아직 없습니다")).toBeVisible();
});

test("지점장으로 로그인하면 직원 메뉴만 보이고 지점 메뉴는 안 보인다", async ({
  page,
}) => {
  await loginAs(page, E2E_EMAILS.branchManager);
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole("link", { name: "직원" })).toBeVisible();
  await expect(page.getByRole("link", { name: "지점" })).not.toBeVisible();
});

test("본사 계정으로 로그인하면 지점, 직원 메뉴를 모두 본다", async ({
  page,
}) => {
  await loginAs(page, E2E_EMAILS.hqAdmin);
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole("link", { name: "지점" })).toBeVisible();
  await expect(page.getByRole("link", { name: "직원" })).toBeVisible();
});

test("강사가 /admin 주소로 들어가면 404를 본다", async ({ page }) => {
  await loginAs(page, E2E_EMAILS.teacher);
  await page.goto("/admin");
  await expect(page.getByText("페이지를 찾을 수 없습니다")).toBeVisible();
});

test("비활성 계정은 로그인 링크를 눌러도 들어오지 못한다", async ({ page }) => {
  await requestLoginLink(page, E2E_EMAILS.deactivatable);
  await deactivateStaff(E2E_EMAILS.deactivatable);
  const link = await getLatestVerifyLink(E2E_EMAILS.deactivatable);
  await page.goto(link);
  await expect(page).toHaveURL(/\/login\?error=inactive/);
  await expect(page.getByText("로그인할 수 없는 계정입니다")).toBeVisible();
});
