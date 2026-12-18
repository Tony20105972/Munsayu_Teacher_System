import {
  existsSync,
  mkdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { test, type Page, type TestInfo } from "@playwright/test";
import { qaEnv } from "../../../scripts/qa/env.mjs";
import { loginAsQa } from "./login";

// 시나리오를 단계 테스트로 나눠, 고친 뒤에는 실패한 단계만 다시 돌린다 (5분 루프, 설계 문서 3절).
// - 단계 제목은 "QA-S01 [3/7] 이름". qa.mjs sync는 1~7단계가 모두 돈 실행만 시나리오 통과로 센다
// - 앞 단계가 만든 값(이름, ID, 메일)은 test-results/qa-state/<시나리오>-<프로젝트>.json에 남고 뒤 단계는 거기서 읽는다.
//   pnpm qa:try "QA-S01 \[4/" 처럼 한 단계만 돌려도 앞 단계를 다시 하지 않는다. 전체 실행이면 1단계가 새 값으로 다시 쓴다
// - 로그인 상태도 같은 곳에 계정별로 남겨 30분 동안 다시 쓴다 (loginAs)
const DIR = path.join("test-results", "qa-state");
type Bag = Record<string, string>;

export function scenarioState(key: string, testInfo: TestInfo) {
  const file = path.join(DIR, `${key}-${testInfo.project.name}.json`);
  const read = (): Bag =>
    existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
  const write = (bag: Bag) => {
    mkdirSync(DIR, { recursive: true });
    writeFileSync(file, JSON.stringify(bag, null, 1));
    return bag;
  };
  return {
    // 1단계: 새 실행의 값으로 파일을 다시 쓴다
    reset: <T extends Bag>(values: T): T => {
      write(values);
      return values;
    },
    // 단계가 새로 만든 값(예: 반 ID)을 더한다
    save: (values: Bag) => write({ ...read(), ...values }),
    // 뒤 단계: 필요한 값이 없으면 앞 단계부터 돌리라고 알리고 건너뛴다 (실패가 아니라 건너뜀)
    need<K extends string>(...keys: K[]): Record<K, string> {
      const bag = read();
      const missing = keys.filter((k) => !bag[k]);
      test.skip(
        missing.length > 0,
        `앞 단계 값 없음(${missing.join(", ")}): 앞 단계부터 돌리세요`,
      );
      return bag as Record<K, string>;
    },
  };
}

// 로그인 상태를 계정별로 저장해 다시 쓴다. home: 로그인 뒤 그 계정의 첫 화면 (/t, /admin).
// 저장한 상태가 없거나, 30분이 지났거나, 넣어 봤는데 로그인 화면으로 가면 메일 링크로 새로 로그인한다.
// 첫 로그인 자체를 확인하는 단계(초대된 강사의 첫 로그인)는 loginAsQa를 그대로 쓴다.
const authFile = (email: string) =>
  path.join(
    DIR,
    "auth",
    `${new URL(qaEnv.baseUrl!).host.replace(/[^a-z0-9]/gi, "_")}-${email}.json`,
  );

// 지금 페이지의 로그인 상태를 저장한다 (loginAsQa로 직접 로그인한 뒤 다음 단계가 다시 쓰게)
export async function saveLogin(page: Page, email: string) {
  const file = authFile(email);
  mkdirSync(path.dirname(file), { recursive: true });
  await page.context().storageState({ path: file });
}

export async function loginAs(page: Page, email: string, home: string) {
  const file = authFile(email);
  const ctx = page.context();
  await ctx.clearCookies();
  if (existsSync(file) && Date.now() - statSync(file).mtimeMs < 30 * 60_000) {
    await ctx.addCookies(JSON.parse(readFileSync(file, "utf8")).cookies);
    await page.goto(home);
    if (!page.url().includes("/login")) return;
    await ctx.clearCookies();
  }
  await loginAsQa(page, email);
  await saveLogin(page, email);
}

// 폼을 누르기 전에 React가 붙었는지 기다린다 (고정 대기 waitForTimeout 대신).
// 붙기 전에 누르면 서버 액션 대신 빈 제출이 될 수 있다
export async function hydrated(page: Page, selector = "form") {
  await page.waitForFunction(
    (sel) => {
      const el = document.querySelector(sel);
      return !!el && Object.keys(el).some((k) => k.startsWith("__react"));
    },
    selector,
    { timeout: 15_000 },
  );
}
