import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { redirect, notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/server/db/client";
import { staff } from "@/server/db/schema";
import { createClient } from "@/server/supabase/server";
import { time } from "@/server/perf/timing";
import type { Role, Staff } from "./types";

// 미들웨어(proxy.ts)가 /t, /admin 요청에서 이미 Supabase Auth API로
// 검증한 이메일을 헤더로 받으면 여기서 다시 getUser()를 부르지 않는다.
// 이 헤더가 없는 요청(예: "/")에서는 그대로 직접 검증한다
export async function getVerifiedEmail(): Promise<string | null> {
  const h = await headers();
  const verified = h.get("x-verified-staff-email");
  console.log(
    JSON.stringify({
      evt: "debug-bug004",
      hasHeader: verified !== null,
      headerEmpty: verified === "",
    }),
  );
  if (verified !== null) {
    return verified || null;
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await time("auth:getUser", () => supabase.auth.getUser());
  console.log(
    JSON.stringify({ evt: "debug-bug004-fallback", hasUser: !!user }),
  );
  return user?.email ?? null;
}

export const getCurrentStaff = cache(async (): Promise<Staff | null> => {
  const email = await getVerifiedEmail();
  if (!email) {
    return null;
  }

  const [row] = await time("db:staffByEmail", () =>
    db
      .select()
      .from(staff)
      .where(eq(staff.email, email.toLowerCase()))
      .limit(1),
  );

  console.log(
    JSON.stringify({
      evt: "debug-bug004-staff",
      found: !!row,
      active: row?.active ?? null,
      role: row?.role ?? null,
    }),
  );
  if (!row || !row.active) {
    return null;
  }

  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    branchId: row.branchId,
    active: row.active,
  };
});

export async function requireStaff(): Promise<Staff> {
  const current = await getCurrentStaff();
  if (!current) {
    redirect("/login");
  }
  return current;
}

export async function requireRole(...roles: Role[]): Promise<Staff> {
  const current = await requireStaff();
  if (!roles.includes(current.role)) {
    notFound();
  }
  return current;
}
