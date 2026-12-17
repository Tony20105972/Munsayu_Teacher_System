import { expect, test } from "@playwright/test";
import { QA_ACCOUNTS } from "../../scripts/qa/accounts";
import { loginAsQa } from "./helpers/login";

// 작업 1 확인: 미리보기에서 점검 계정 5개가 로그인된다. pnpm qa:seed로 먼저 데이터를 넣어야 한다.
for (const account of QA_ACCOUNTS) {
  test(`${account.email}로 로그인하면 ${account.destination}로 간다`, async ({
    page,
  }) => {
    await loginAsQa(page, account.email);
    await expect(page).toHaveURL(new RegExp(`${account.destination}$`));
  });
}
