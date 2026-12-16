import { expect, test } from "@playwright/test";

test("로그인 전 홈에 들어가면 로그인 화면으로 간다", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "강사 로그인" }),
  ).toBeVisible();
});
