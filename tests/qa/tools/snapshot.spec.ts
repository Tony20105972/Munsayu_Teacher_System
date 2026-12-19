import { mkdirSync, writeFileSync } from "node:fs";
import { test } from "@playwright/test";
import { loginAsQa } from "../helpers/login";

// pnpm qa:snap -- 경로 [계정]   예) pnpm qa:snap /t/record qa-teacher
// 화면의 접근성 구조(역할과 이름)를 짧게 보여 준다. 시나리오를 쓰기 전에 버튼, 입력칸의 실제 이름을 확인해
// 소스를 읽지 않고도 getByRole(…, { name })로 정확한 선택자를 쓰게 한다 (BUG-004: 이름 없는 선택자가 다른 버튼을 누름).
// 전체 구조는 test-results/snap/<경로>.yml, 화면에는 누를 수 있는 것과 제목만 나온다.
const target = process.env.QA_SNAP_PATH || "/t";
const who = process.env.QA_SNAP_AS || "qa-teacher";
const INTERACTIVE =
  /^\s*- (button|link|textbox|combobox|checkbox|radio|switch|tab|menuitem|option|heading|spinbutton|searchbox|slider|dialog|alert)\b/;

test(`화면 구조 ${target} (${who})`, async ({ page }) => {
  if (who !== "anon")
    await loginAsQa(page, who.includes("@") ? who : `${who}@cosmo.test`);
  await page.goto(target);
  await page.waitForLoadState("domcontentloaded");
  const yml = await page.locator("body").ariaSnapshot();
  const slug =
    target.replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_|_$/g, "") || "root";
  mkdirSync("test-results/snap", { recursive: true });
  writeFileSync(`test-results/snap/${slug}.yml`, yml);
  const lines = yml.split("\n").filter((l) => INTERACTIVE.test(l));
  console.log(
    `\n${page.url()}\n${lines.slice(0, 80).join("\n")}${lines.length > 80 ? `\n… ${lines.length - 80}줄 더 (test-results/snap/${slug}.yml)` : ""}`,
  );
});
