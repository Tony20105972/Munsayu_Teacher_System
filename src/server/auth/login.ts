import { eq } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { redirect } from "next/navigation";
import { db } from "@/server/db/client";
import { staff } from "@/server/db/schema";
import { createClient } from "@/server/supabase/server";
import { env } from "@/server/env";

export const GENERIC_MESSAGE = "등록된 이메일이면 로그인 링크를 보냈습니다.";

type SignInWithOtp = (
  email: string,
  options: { emailRedirectTo: string },
) => Promise<void>;

// requestMagicLinkFor: 미등록, 비활성 이메일도 같은 문구를 돌려주고 메일을 보내지 않는다 (사용자 열거 방지).
// scope-exempt: 로그인 전이라 호출한 사람의 scope가 없다
export async function requestMagicLinkFor(
  email: string,
  deps: {
    db: PgDatabase<PgQueryResultHKT>;
    signInWithOtp: SignInWithOtp;
    emailRedirectTo: string;
  },
): Promise<{ message: string }> {
  const normalized = email.trim().toLowerCase();

  const [row] = await deps.db
    .select()
    .from(staff)
    .where(eq(staff.email, normalized))
    .limit(1);

  if (row?.active) {
    await deps.signInWithOtp(normalized, {
      emailRedirectTo: deps.emailRedirectTo,
    });
  }

  return { message: GENERIC_MESSAGE };
}

export async function requestMagicLink(formData: FormData): Promise<void> {
  "use server";
  const supabase = await createClient();
  await requestMagicLinkFor(String(formData.get("email") ?? ""), {
    db,
    signInWithOtp: async (otpEmail, options) => {
      const { error } = await supabase.auth.signInWithOtp({
        email: otpEmail,
        options,
      });
      // 화면에는 같은 문구를 보이되(사용자 열거 방지), 메일을 못 보낸 이유는 로그에 남긴다. 메일 주소는 남기지 않는다
      // 흔한 이유: over_email_send_rate_limit(기본 메일 서버는 시간당 2통), email_address_not_authorized(기본 메일 서버는 팀원 주소만)
      if (error) {
        console.error(
          JSON.stringify({
            evt: "magic-link-failed",
            code: error.code ?? null,
            status: error.status ?? null,
          }),
        );
      }
    },
    emailRedirectTo: `${env.APP_URL}/auth/callback`,
  });
  redirect("/login?sent=1");
}

export async function signOut(): Promise<void> {
  "use server";
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
