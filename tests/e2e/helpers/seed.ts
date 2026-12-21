import { config } from "dotenv";

config({ path: ".env.local" });

import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { eq, sql as rawSql } from "drizzle-orm";
import { branches, staff } from "@/server/db/schema";

export const BRANCH_NAME = "e2e 테스트 지점";

export const E2E_EMAILS = {
  hqAdmin: "e2e-hq@cosmo.test",
  branchManager: "e2e-branch@cosmo.test",
  teacher: "e2e-teacher@cosmo.test",
  deactivatable: "e2e-deactivatable@cosmo.test",
  newTeacher: "e2e-newteacher@cosmo.test",
} as const;

export async function seedAuthFixtures() {
  const sql = postgres(process.env.DATABASE_URL!, { prepare: false });
  const db = drizzle(sql);

  const [branch] = await db
    .insert(branches)
    .values({ name: BRANCH_NAME })
    .onConflictDoUpdate({ target: branches.name, set: { name: BRANCH_NAME } })
    .returning({ id: branches.id });
  const branchId = branch!.id;

  await db
    .insert(staff)
    .values([
      {
        email: E2E_EMAILS.hqAdmin,
        name: "e2e 본사",
        role: "hq_admin",
        branchId: null,
      },
      {
        email: E2E_EMAILS.branchManager,
        name: "e2e 지점장",
        role: "branch_manager",
        branchId,
      },
      {
        email: E2E_EMAILS.teacher,
        name: "e2e 강사",
        role: "teacher",
        branchId,
      },
      {
        email: E2E_EMAILS.deactivatable,
        name: "e2e 비활성 예정 강사",
        role: "teacher",
        branchId,
      },
      {
        email: E2E_EMAILS.newTeacher,
        name: "e2e 새 강사",
        role: "teacher",
        branchId,
      },
    ])
    .onConflictDoUpdate({
      target: staff.email,
      set: {
        name: rawSql`excluded.name`,
        role: rawSql`excluded.role`,
        branchId: rawSql`excluded.branch_id`,
        active: true,
      },
    });

  return async function cleanup() {
    await sql.end();
  };
}

export async function deactivateStaff(email: string) {
  const sql = postgres(process.env.DATABASE_URL!, { prepare: false });
  const db = drizzle(sql);
  await db.update(staff).set({ active: false }).where(eq(staff.email, email));
  await sql.end();
}
