import { chromium } from "@playwright/test";

const MAILPIT_URL = "http://127.0.0.1:54324";
const BASE = "http://localhost:3000";

async function getLatestVerifyLink(toAddress) {
  const deadline = Date.now() + 10_000;
  let id;
  while (Date.now() < deadline) {
    const res = await fetch(`${MAILPIT_URL}/api/v1/messages?limit=50`);
    const body = await res.json();
    const match = body.messages.find((m) =>
      m.To.some((to) => to.Address === toAddress),
    );
    if (match) {
      id = match.ID;
      break;
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  if (!id) throw new Error("no mail found");
  const res = await fetch(`${MAILPIT_URL}/api/v1/message/${id}`);
  const body = await res.json();
  const source = body.Text || body.HTML;
  const match = source.match(/https?:\/\/[^\s"<]*\/auth\/v1\/verify[^\s"<]*/);
  if (!match) throw new Error("no verify link");
  return match[0];
}

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
});
const page = await context.newPage();

await page.goto(`${BASE}/login`);
await page.getByLabel("이메일").fill("seed-teacher@cosmo.test");
await page.getByRole("button", { name: "로그인 링크 받기" }).click();
await page.waitForURL(/[?&]sent=1/);
const link = await getLatestVerifyLink("seed-teacher@cosmo.test");
await page.goto(link);
await page.waitForLoadState("networkidle");

const routes = ["/t/record/55bdca93-79e0-468d-9608-da4301bcd0ae"];
const viewports = {
  mobile: { width: 390, height: 844 },
  desktop: { width: 1366, height: 900 },
};

for (const route of routes) {
  for (const [vp, size] of Object.entries(viewports)) {
    await page.setViewportSize(size);
    await page.goto(`${BASE}${route}`, { waitUntil: "networkidle" });
    const name = route.replace(/^\//, "").replace(/[^\w가-힣-]+/g, "_");
    const file = `artifacts/screens/${name}_${vp}.png`;
    await page.screenshot({ path: file, fullPage: true });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    console.log(`${file}${overflow ? "  ⚠ 가로 스크롤 있음" : ""}`);
  }
}

await browser.close();
