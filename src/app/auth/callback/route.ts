import { NextResponse, type NextRequest } from "next/server";
import { resolveLoginCallback } from "@/server/auth/callback";
import { createClient } from "@/server/supabase/server";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const supabase = await createClient();

  if (code) {
    await supabase.auth.exchangeCodeForSession(code);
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
