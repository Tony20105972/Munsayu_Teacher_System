import "server-only";
import { createClient } from "@supabase/supabase-js";
import { env } from "@/server/env";

export type LoginRef = { authUserId: string | null; email: string };

// 지운 직원의 Supabase 로그인 계정을 지운다. auth_user_id가 아직 없으면(한 번도 로그인 안 함) 메일로 찾는다.
// 못 지운 계정 수를 돌려준다. 로그인 계정이 남아도 직원 행이 없으면 로그인되지 않는다.
export async function deleteLogins(refs: LoginRef[]): Promise<number> {
  if (refs.length === 0) return 0;
  const admin = createClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { persistSession: false } },
  ).auth.admin;

  const ids = new Set(
    refs.flatMap((r) => (r.authUserId ? [r.authUserId] : [])),
  );
  const emails = new Set(
    refs.filter((r) => !r.authUserId).map((r) => r.email.toLowerCase()),
  );
  for (let page = 1; emails.size > 0 && page <= 20; page++) {
    const { data, error } = await admin.listUsers({ page, perPage: 1000 });
    if (error) break;
    for (const u of data.users) {
      const email = (u.email ?? "").toLowerCase();
      if (emails.has(email)) {
        ids.add(u.id);
        emails.delete(email);
      }
    }
    if (data.users.length < 1000) break;
  }

  let failed = 0;
  for (const id of ids) {
    const { error } = await admin.deleteUser(id);
    if (error && error.status !== 404) failed++;
  }
  return failed;
}
