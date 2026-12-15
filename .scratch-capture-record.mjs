import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";

const BASE = "http://localhost:3000";
const MAILPIT_URL = "http://127.0.0.1:54324";
const EMAIL = "seed-teacher@cosmo.test";
const OUT = "artifacts/screens";
mkdirSync(OUT, { recursive: true });

async function findLatestMessageId(toAddress) {
  const deadline = Date.now() + 10_000;
  while (Date.now() < deadline) {
    const res = await fetch(`${MAILPIT_URL}/api/v1/messages?limit=50`);
    const body = await res.json();
    const match = body.messages.find((m) =>
      m.To.some((to) => to.Address === toAddress),
    );
    if (match) return match.ID;
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Mailpit: no message for ${toAddress}`);
}

async function getLatestVerifyLink(toAddress) {
  const id = await findLatestMessageId(toAddress);
  const res = await fetch(`${MAILPIT_URL}/api/v1/message/${id}`);
  const body = await res.json();
  const source = body.Text || body.HTML;
  const match = source.match(/https?:\/\/[^\s"<]*\/auth\/v1\/verify[^\s"<]*/);
  if (!match) throw new Error("verify link not found in email body");
  return match[0];
}

const viewports = {
  mobile: { width: 390, height: 844 },
  desktop: { width: 1366, height: 900 },
};

const browser = await chromium.launch();

for (const [vp, size] of Object.entries(viewports)) {
  const page = await browser.newPage({ viewport: size });

  await page.goto(`${BASE}/login`);
  await page.getByLabel("이메일").fill(EMAIL);
  await page.getByRole("button", { name: "로그인 링크 받기" }).click();
  await page.waitForURL(/[?&]sent=1/);

  const link = await getLatestVerifyLink(EMAIL);
  await page.goto(link);

  await page.goto(`${BASE}/t/record?date=2026-12-19`, {
    waitUntil: "networkidle",
  });
  console.log(`[${vp}] record page at:`, page.url());

  const file = `${OUT}/t_record_${vp}.png`;
  await page.screenshot({ path: file, fullPage: true });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  console.log(`${file}${overflow ? "  ⚠ 가로 스크롤 있음" : ""}`);

  await page.close();
}

await browser.close();
