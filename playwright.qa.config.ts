import { defineConfig, devices } from "@playwright/test";
import {
  assertQaSafe,
  isLocalQa,
  qaBypassHeaders,
  qaEnv,
} from "./scripts/qa/env.mjs";

assertQaSafe();

// 한 번의 실행(모든 작업자)이 같은 이름 접미사를 쓰게 한다 (tests/qa/helpers/rehearsal.ts uniq)
process.env.QA_RUN_ID ||= new Date()
  .toISOString()
  .slice(5, 16)
  .replace(/[-T:]/g, "");
// 도구 실행(pnpm qa:snap)은 점검 결과 파일(qa-report.json)을 건드리지 않는다
const isTool = !!process.env.QA_TOOL;

export default defineConfig({
  testDir: "tests/qa",
  // 레거시 관점 테스트(2026-12-18 중단)는 기본 실행에서 뺀다. 필요하면 QA_LEGACY=1
  // 화면 구조 도구(tools/)는 pnpm qa:snap으로만 돈다
  testIgnore: [
    ...(process.env.QA_LEGACY ? [] : ["legacy/**"]),
    ...(isTool ? [] : ["tools/**"]),
  ],
  // Playwright가 시작할 때 outputDir을 통째로 지운다. test-results 바로 아래에
  // qa-deployed.json(wait-deploy.mjs)과 qa-report.json(아래 reporter)을 두므로,
  // outputDir을 한 단계 안쪽으로 둬 그 둘이 실행마다 지워지지 않게 한다.
  outputDir: "test-results/artifacts",
  // 미리보기(원격) 대상이라 기다림이 대부분이다: 병렬로 돌린다.
  // 데이터를 바꾸는 사양은 파일 안에서 test.describe.configure({ mode: "serial" })로 묶고, 자기 몫의 점검 데이터만 쓴다.
  fullyParallel: true,
  workers: 4,
  forbidOnly: !!process.env.CI,
  // 한 번 재시도: 네트워크 흔들림과 진짜 실패를 가른다 (재시도 후 통과는 qa.mjs sync가 '재시도 후 통과'로 적는다)
  retries: 1,
  // line은 실패만 길게 보여 준다. json은 qa.mjs sync가 읽어 점검 목록에 기록한다
  reporter: isTool
    ? [["line"]]
    : [
        ["line"],
        [
          "json",
          {
            // 맥 실행(pnpm qa:local) 결과는 따로 둬서 qa.mjs sync가 미리보기 결과로 착각하지 않게 한다
            outputFile: isLocalQa
              ? "test-results/qa-report-local.json"
              : "test-results/qa-report.json",
          },
        ],
      ],
  use: {
    baseURL: qaEnv.baseUrl,
    extraHTTPHeaders: qaBypassHeaders(),
    trace: "on-first-retry",
    // 실패한 화면을 남긴다 (qa.mjs sync가 경로를 보여 준다). 앱을 의심하기 전에 테스트가 본 화면부터 본다
    screenshot: "only-on-failure",
  },
  // 미리보기 배포를 대상으로 한다. 로컬 개발 서버를 띄우지 않는다 (webServer 없음)
  projects: [
    {
      // 휴대폰 폭은 화면 관점(QA-C)과 @mobile 태그(학부모 리포트 등)만. 나머지 관점은 PC 한 번이면 된다
      name: "mobile",
      grep: /QA-C\d{2}|@mobile/,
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
