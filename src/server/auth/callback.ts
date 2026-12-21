import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/server/db/client";
import { staff } from "@/server/db/schema";

type CallbackResult =
  | { ok: true; destination: string }
  | { ok: false; reason: "no-staff" | "inactive" };

// resolveLoginCallback: 로그인 직후 신원을 확정한다. app 라우트가 DB를 직접 부르지 않도록 여기 둔다.
// scope-exempt: 로그인 직후, 아직 신원 확정 전
export async function resolveLoginCallback(
  email: string,
  authUserId: string,
): Promise<CallbackResult> {
  const normalized = email.toLowerCase();
  const [row] = await db
    .select()
    .from(staff)
    .where(eq(staff.email, normalized))
    .limit(1);

  if (!row) {
    return { ok: false, reason: "no-staff" };
  }
  if (!row.active) {
    return { ok: false, reason: "inactive" };
  }

  await db
    .update(staff)
    .set({
      authUserId: row.authUserId ?? authUserId,
      lastLoginAt: new Date(),
    })
    .where(eq(staff.id, row.id));

  return { ok: true, destination: row.role === "teacher" ? "/t" : "/admin" };
}
