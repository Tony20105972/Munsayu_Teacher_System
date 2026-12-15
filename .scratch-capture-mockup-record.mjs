import path from "node:path";
import { chromium } from "@playwright/test";

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.goto(
  "file://" +
    path.resolve("docs/design/mockups/COSMO_강사페이지_시안.html") +
    "#record",
);
await page.waitForTimeout(500);
await page.screenshot({
  path: "artifacts/screens/mockup_record_mobile.png",
  fullPage: true,
});
await browser.close();
console.log("done");
