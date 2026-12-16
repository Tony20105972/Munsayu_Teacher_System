import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";

const base = process.env.SCREENS_BASE_URL || "http://localhost:3000";
const mailpitUrl = process.env.MAILPIT_URL || "http://127.0.0.1:54324";
const email = "seed-teacher@cosmo.test";
const out = "artifacts/screens";
mkdirSync(out, { recursive: true });

async function findLatestMessageId(toAddress) {
  const deadline = Date.now() + 10_000;
  while (Date.now() < deadline) {
    const res = await fetch(`${mailpitUrl}/api/v1/messages?limit=50`);
    const body = await res.json();
    const match = body.messages.find((m) =>
      m.To.some((t) => t.Address === toAddress),
    );
    if (match) return match.ID;
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`mailpit: no message for ${toAddress}`);
}

async function getLatestVerifyLink(toAddress) {
  const id = await findLatestMessageId(toAddress);
  const res = await fetch(`${mailpitUrl}/api/v1/message/${id}`);
  const body = await res.json();
  const source = body.Text || body.HTML;
  const match = source.match(/https?:\/\/[^\s"<]*\/auth\/v1\/verify[^\s"<]*/);
  if (!match) throw new Error("verify link not found in email body");
  return match[0];
}

const args = process.argv.slice(2);
const val = (k) => {
  const i = args.indexOf(k);
  return i >= 0 ? args[i + 1] : undefined;
};
const routes = (val("--routes") || "/t").split(",").filter(Boolean);

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
});
const page = await context.newPage();

await page.goto(`${base}/login`, { waitUntil: "networkidle" });
await page.getByLabel("이메일").fill(email);
await page.getByRole("button", { name: "로그인 링크 받기" }).click();
await page.waitForURL(/[?&]sent=1/);

const link = await getLatestVerifyLink(email);
await page.goto(link, { waitUntil: "networkidle" });
console.log("logged in, landed at", page.url());

const viewports = {
  mobile: { width: 390, height: 844 },
  desktop: { width: 1366, height: 900 },
};
for (const r of routes) {
  const name = r.replace(/^\//, "").replace(/[^\w가-힣-]+/g, "_") || "home";
  for (const [vp, size] of Object.entries(viewports)) {
    await page.setViewportSize(size);
    await page.goto(`${base}${r}`, { waitUntil: "networkidle" });
    const file = `${out}/${name}_${vp}.png`;
    await page.screenshot({ path: file, fullPage: true });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    console.log(`${file}${overflow ? "  ⚠ overflow" : ""}`);
  }
}

await browser.close();
