import { expect, test } from "@playwright/test";

test("홈이 열리고 제목이 보인다", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "COSMO" })).toBeVisible();
});
