import { NextResponse, type NextRequest } from "next/server";
import { resolveLoginCallback } from "@/server/auth/callback";
import { pickVerification } from "@/server/auth/callback-verification";
import { createClient } from "@/server/supabase/server";

export async function GET(request: NextRequest) {
  const verification = pickVerification({
    code: request.nextUrl.searchParams.get("code"),
    tokenHash: request.nextUrl.searchParams.get("token_hash"),
    type: request.nextUrl.searchParams.get("type"),
  });
  const supabase = await createClient();

  let verifyError: { message: string } | null = null;
  if (verification?.kind === "code") {
    ({ error: verifyError } = await supabase.auth.exchangeCodeForSession(
      verification.code,
    ));
  } else if (verification?.kind === "otp") {
    ({ error: verifyError } = await supabase.auth.verifyOtp({
      type: verification.type,
      token_hash: verification.tokenHash,
    }));
  }

  // 검증이 실패하면(만료된 링크, 막 만들어진 계정의 첫 검증 등) 그대로 두지 않고
  // 로그아웃한다. 아니면 브라우저에 이미 다른 사람의 세션이 남아 있을 때 실패를
  // 성공처럼 보이게 해 그 사람 화면으로 들어간다 (BUG-S01-001)
  if (verifyError) {
    await supabase.auth.signOut();
    return NextResponse.redirect(new URL("/login?error=inactive", request.url));
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user?.email) {
    return NextResponse.redirect(new URL("/login?error=inactive", request.url));
  }

  const result = await resolveLoginCallback(user.email, user.id);

  if (!result.ok) {
    await supabase.auth.signOut();
    return NextResponse.redirect(new URL("/login?error=inactive", request.url));
  }

  return NextResponse.redirect(new URL(result.destination, request.url));
}
