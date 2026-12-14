import { eq } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { staff } from "@/server/db/schema";

// createAdminIfMissing: 첫 본사 계정을 만드는 유일한 방법 (화면 없음). 같은 이메일이 있으면 아무것도 안 함.
// scope-exempt: 로그인 전, 아직 직원이 없는 상태에서 쓰는 설치 스크립트
export async function createAdminIfMissing(
  deps: { db: PgDatabase<PgQueryResultHKT> },
  email: string,
  name: string,
): Promise<{ created: boolean }> {
  const normalized = email.trim().toLowerCase();

  const [existing] = await deps.db
    .select()
    .from(staff)
    .where(eq(staff.email, normalized))
    .limit(1);

  if (existing) {
    return { created: false };
  }

  await deps.db.insert(staff).values({
    email: normalized,
    name,
    role: "hq_admin",
    active: true,
  });

  return { created: true };
}
