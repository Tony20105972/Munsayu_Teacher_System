import { eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/server/db/client";
import { staff } from "@/server/db/schema";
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

  // scope-exempt: 로그인 직후, 아직 신원 확정 전
  const [row] = await db
    .select()
    .from(staff)
    .where(eq(staff.email, user.email.toLowerCase()))
    .limit(1);

  if (!row || !row.active) {
    await supabase.auth.signOut();
    return NextResponse.redirect(new URL("/login?error=inactive", request.url));
  }

  await db
    .update(staff)
    .set({
      authUserId: row.authUserId ?? user.id,
      lastLoginAt: new Date(),
    })
    .where(eq(staff.id, row.id));

  const destination = row.role === "teacher" ? "/t" : "/admin";
  return NextResponse.redirect(new URL(destination, request.url));
}
