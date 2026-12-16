import { chromium } from "@playwright/test";
import path from "node:path";

const file =
  "file://" +
  path.resolve("docs/design/mockups/COSMO_강사페이지_시안.html") +
  "#record";

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
await page.goto(file, { waitUntil: "networkidle" });
await page.click('a[data-s="record"]');
await page.waitForTimeout(300);
await page.screenshot({
  path: "artifacts/screens/mockup_record_desktop.png",
  fullPage: true,
});
await browser.close();
console.log("saved artifacts/screens/mockup_record_desktop.png");
