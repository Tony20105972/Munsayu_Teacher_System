import "server-only";
import { cache } from "react";
import { redirect, notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/server/db/client";
import { staff } from "@/server/db/schema";
import { createClient } from "@/server/supabase/server";
import { time } from "@/server/perf/timing";
import type { Role, Staff } from "./types";

export const getCurrentStaff = cache(async (): Promise<Staff | null> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await time("auth:getUser", () => supabase.auth.getUser());
  if (!user?.email) {
    return null;
  }

  const [row] = await time("db:staffByEmail", () =>
    db
      .select()
      .from(staff)
      .where(eq(staff.email, user.email!.toLowerCase()))
      .limit(1),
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
