import type { Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { qaEnv } from "../../../scripts/qa/env.mjs";

// loginAsQa: 메일함 없이 로그인한다. 서비스 키로 magiclink를 만들어 받은 hashed_token으로
// /auth/callback?token_hash=…&type=magiclink에 들어간다 (설계 문서 1절).
// 같은 계정으로 짧은 간격 안에 다시 링크를 만들면(여러 점검 항목이 같은 계정을 재사용) Supabase가
// 이전 토큰을 돌려줘 verifyOtp가 실패하는 경우가 있어, 그 경우에만 새 링크로 다시 시도한다.
export async function loginAsQa(page: Page, email: string) {
  const admin = createClient(qaEnv.supabaseUrl!, qaEnv.serviceRoleKey!, {
    auth: { persistSession: false },
  }).auth.admin;

  const maxAttempts = 3;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const { data, error } = await admin.generateLink({
      type: "magiclink",
      email,
    });
    const hashedToken = data?.properties?.hashed_token;
    if (error || !hashedToken) {
      throw new Error(
        `로그인 링크를 못 만들었습니다 (${email}): ${error?.message ?? "hashed_token 없음"}`,
      );
    }

    const url = new URL("/auth/callback", qaEnv.baseUrl);
    url.searchParams.set("token_hash", hashedToken);
    url.searchParams.set("type", "magiclink");
    await page.goto(url.toString());

    if (!page.url().includes("error=inactive")) return;
    if (attempt < maxAttempts) await page.waitForTimeout(1500);
  }
}
