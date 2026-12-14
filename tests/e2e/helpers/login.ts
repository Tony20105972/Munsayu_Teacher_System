import type { Page } from "@playwright/test";
import { getLatestVerifyLink } from "./mailpit";

export async function requestLoginLink(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("이메일").fill(email);
  await page.getByRole("button", { name: "로그인 링크 받기" }).click();
  await page.waitForURL(/[?&]sent=1/);
}

export async function loginAs(page: Page, email: string) {
  await requestLoginLink(page, email);
  const link = await getLatestVerifyLink(email);
  await page.goto(link);
}
