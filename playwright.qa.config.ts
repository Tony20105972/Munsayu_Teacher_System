import { defineConfig, devices } from "@playwright/test";
import { assertQaSafe, qaBypassHeaders, qaEnv } from "./scripts/qa/env.mjs";

assertQaSafe();

export default defineConfig({
  testDir: "tests/qa",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: "list",
  use: {
    baseURL: qaEnv.baseUrl,
    extraHTTPHeaders: qaBypassHeaders(),
    trace: "on-first-retry",
  },
  // 미리보기 배포를 대상으로 한다. 로컬 개발 서버를 띄우지 않는다 (webServer 없음)
  projects: [
    {
      name: "mobile",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 390, height: 844 },
      },
    },
    {
      name: "desktop",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1366, height: 900 },
      },
    },
  ],
});
