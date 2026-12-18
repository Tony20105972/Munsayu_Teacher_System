import { appendFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { expect, type Page, type TestInfo } from "@playwright/test";
import { rehearsalDir } from "./rehearsal";

// S05 지나가며 재기: 시나리오가 화면을 지날 때마다 부른다.
//   await timed(page, testInfo, "수업 기록", () => page.getByRole("link", { name: "수업 기록" }).click());
// 이동 시간, 가로 스크롤(넘침), 캡처를 남기고 test-results/qa-measure.jsonl에 한 줄씩 쌓는다.
// 요약은 node scripts/agent/qa.mjs measure (느린 화면, 넘치는 화면만). 캡처를 하나씩 열지 않는다.
const LIMIT_MS = Number(process.env.QA_SCREEN_LIMIT_MS || 2500); // 브라우저에서 잰 화면 이동 전체 (서버 처리 1초 + 네트워크, 그리기)

// 서버 redirect() 뒤 클라이언트 쪽 2차 이동이 겹치면 evaluate 중 컨텍스트가 파괴될 수 있어, 이동이 가라앉을 때까지 기다렸다가 한 번 다시 시도한다
async function afterNavigationSettles<T>(
  page: Page,
  run: () => Promise<T>,
): Promise<T> {
  try {
    return await run();
  } catch (err) {
    if (
      !(err instanceof Error) ||
      !err.message.includes("Execution context was destroyed")
    ) {
      throw err;
    }
    await page.waitForLoadState("domcontentloaded").catch(() => {});
    return run();
  }
}

export async function measure(
  page: Page,
  testInfo: TestInfo,
  label: string,
  ms?: number,
) {
  const overflow = await afterNavigationSettles(page, () =>
    page.evaluate(() => {
      const d = document.documentElement;
      return d.scrollWidth > d.clientWidth + 1;
    }),
  );
  const shot = path.join(
    rehearsalDir(),
    "screens",
    `${label.replace(/[^\p{L}\p{N}]+/gu, "-")}-${testInfo.project.name}.png`,
  );
  mkdirSync(path.dirname(shot), { recursive: true });
  await afterNavigationSettles(page, () =>
    page.screenshot({ path: shot, fullPage: true }),
  );
  mkdirSync("test-results", { recursive: true });
  appendFileSync(
    "test-results/qa-measure.jsonl",
    `${JSON.stringify({ at: new Date().toISOString(), test: testInfo.title.slice(0, 12), project: testInfo.project.name, label, path: new URL(page.url()).pathname, ms: ms ?? null, overflow, shot })}\n`,
  );
  expect
    .soft(
      overflow,
      `${label}: 가로 스크롤(넘침) 없음 [${testInfo.project.name}]`,
    )
    .toBe(false);
  if (ms !== undefined)
    expect
      .soft(ms, `${label}: 화면 이동 ${LIMIT_MS}ms 이하`)
      .toBeLessThanOrEqual(LIMIT_MS);
}

// 화면을 바꾸는 동작을 감싸 이동 시간을 재고 measure까지 한다
export async function timed(
  page: Page,
  testInfo: TestInfo,
  label: string,
  action: () => Promise<unknown>,
) {
  const t0 = Date.now();
  await action();
  await page.waitForLoadState("domcontentloaded");
  await page
    .waitForFunction(
      () => !document.body.innerText.includes("불러오는 중"),
      undefined,
      { timeout: 15_000 },
    )
    .catch(() => {});
  await measure(page, testInfo, label, Date.now() - t0);
}
