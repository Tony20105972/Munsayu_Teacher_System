import type { Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { qaEnv } from "../../../scripts/qa/env.mjs";

// loginAsQa: 메일함 없이 로그인한다. 서비스 키로 magiclink를 만들어 받은 hashed_token으로
// /auth/callback?token_hash=…&type=magiclink에 들어간다 (설계 문서 1절).
export async function loginAsQa(page: Page, email: string) {
  const admin = createClient(qaEnv.supabaseUrl!, qaEnv.serviceRoleKey!, {
    auth: { persistSession: false },
  }).auth.admin;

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
}
