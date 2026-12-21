import { expect, test } from "@playwright/test";
import { loginAs } from "./helpers/login";
import { E2E_EMAILS } from "./helpers/seed";

// 관리자 보관함: 메뉴에서 열리고 사진, 주간 피드백, 보낸 리포트 탭과 묶기, 종류 토글이 동작한다
test.beforeEach(({}, testInfo) => {
  test.skip(
    testInfo.project.name !== "desktop",
    "OTP 토큰을 공유하는 테스트라 한 프로젝트에서만 실행",
  );
});

test("관리자 보관함에서 사진, 피드백, 리포트를 오간다", async ({ page }) => {
  await loginAs(page, E2E_EMAILS.branchManager);
  await page.getByRole("link", { name: "보관함" }).click();
  await expect(page.getByRole("heading", { name: "보관함" })).toBeVisible();

  await page.getByRole("link", { name: "반별" }).click();
  await expect(page).toHaveURL(/group=class/);
  await page.getByRole("link", { name: "판서" }).click();
  await expect(page).toHaveURL(/kinds=/);

  await page.getByRole("link", { name: "주간 피드백" }).click();
  await expect(page).toHaveURL(/tab=feedback/);
  await expect(page.getByRole("heading", { name: "보관함" })).toBeVisible();

  await page.getByRole("link", { name: "보낸 리포트" }).click();
  await expect(page).toHaveURL(/tab=reports/);
  await expect(page.getByRole("heading", { name: "보관함" })).toBeVisible();
});
