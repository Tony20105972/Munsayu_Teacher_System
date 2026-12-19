import { expect, test } from "@playwright/test";
import { QA_ACCOUNTS } from "../../scripts/qa/accounts";
import { loginAsQa } from "./helpers/login";

// 작업 1 확인: 미리보기에서 점검 계정들이 로그인된다. pnpm qa:seed로 먼저 데이터를 넣어야 한다.
// 비활성 계정(active:false)은 로그인 자체가 막히는 게 정상이라 여기서 빼고 QA-S04에서 따로 확인한다.
for (const account of QA_ACCOUNTS.filter((a) => a.active !== false)) {
  test(`${account.email}로 로그인하면 ${account.destination}로 간다`, async ({
    page,
  }) => {
    await loginAsQa(page, account.email);
    await expect(page).toHaveURL(new RegExp(`${account.destination}$`));
  });
}
