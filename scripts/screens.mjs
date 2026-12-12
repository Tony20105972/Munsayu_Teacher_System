#!/usr/bin/env node
// 화면 캡처: pnpm screens -- --routes /t,/t/review/w3   (기본 http://localhost:3000, SCREENS_BASE_URL로 변경)
//            pnpm screens -- --mockups                 (docs/design/mockups의 HTML 시안)
//            pnpm screens -- --routes /r/TOKEN --print (A4 PDF도 저장)
// 결과: artifacts/screens/<이름>_<mobile|desktop>.png
import { mkdirSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const args = process.argv.slice(2);
const val = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };
const base = process.env.SCREENS_BASE_URL || 'http://localhost:3000';
const out = 'artifacts/screens';
mkdirSync(out, { recursive: true });

const targets = [];
if (args.includes('--mockups')) {
  for (const f of readdirSync('docs/design/mockups').filter((n) => n.endsWith('.html'))) {
    targets.push({ name: `mockup_${f.replace(/\.html$/, '')}`, url: 'file://' + path.resolve('docs/design/mockups', f) });
  }
}
for (const r of (val('--routes') || (targets.length ? '' : '/')).split(',').filter(Boolean)) {
  targets.push({ name: r.replace(/^\//, '').replace(/[^\w가-힣-]+/g, '_') || 'home', url: base + r });
}

const viewports = { mobile: { width: 390, height: 844 }, desktop: { width: 1366, height: 900 } };
const browser = await chromium.launch();
for (const t of targets) {
  for (const [vp, size] of Object.entries(viewports)) {
    const page = await browser.newPage({ viewport: size });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(t.url, { waitUntil: 'networkidle' });
    const file = `${out}/${t.name}_${vp}.png`;
    await page.screenshot({ path: file, fullPage: true });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    console.log(`${file}${overflow ? '  ⚠ 가로 스크롤 있음' : ''}${errors.length ? `  ⚠ 스크립트 오류 ${errors.length}건` : ''}`);
    if (args.includes('--print') && vp === 'desktop') {
      await page.emulateMedia({ media: 'print' });
      await page.pdf({ path: `${out}/${t.name}_A4.pdf`, format: 'A4', printBackground: true, preferCSSPageSize: true });
      console.log(`${out}/${t.name}_A4.pdf`);
    }
    await page.close();
  }
}
await browser.close();
