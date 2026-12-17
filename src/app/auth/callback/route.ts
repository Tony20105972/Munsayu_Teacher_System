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

  if (verification?.kind === "code") {
    await supabase.auth.exchangeCodeForSession(verification.code);
  } else if (verification?.kind === "otp") {
    await supabase.auth.verifyOtp({
      type: verification.type,
      token_hash: verification.tokenHash,
    });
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
