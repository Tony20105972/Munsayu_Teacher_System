import "server-only";
import { createHmac, randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { assertStudent } from "@/server/auth/scope";
import type { Scope } from "@/server/auth/types";
import { audit } from "@/server/audit";
import { config } from "@/server/config";
import { db as defaultDb } from "@/server/db/client";
import { shareLinks, students } from "@/server/db/schema";
import { env } from "@/server/env";

type Db = PgDatabase<PgQueryResultHKT>;

export function createToken(): string {
  return randomBytes(config.share.tokenBytes).toString("base64url");
}

// DB에는 해시만 저장. 원문 토큰은 발급 시 한 번만 돌려준다
export function hashToken(token: string): string {
  return createHmac("sha256", env.TOKEN_PEPPER).update(token).digest("hex");
}

export async function issueShareLink(
  tx: Db,
  input: {
    targetType: "weekly" | "monthly";
    targetId: string;
    studentId: string;
    createdBy: string;
    token?: string;
  },
): Promise<{ id: string; token: string; expiresAt: Date }> {
  const token = input.token ?? createToken();
  const expiresAt = new Date(
    Date.now() + config.share.expiresInDays * 24 * 60 * 60 * 1000,
  );

  const [row] = await tx
    .insert(shareLinks)
    .values({
      targetType: input.targetType,
      targetId: input.targetId,
      studentId: input.studentId,
      tokenHash: hashToken(token),
      expiresAt,
      createdBy: input.createdBy,
    })
    .returning({ id: shareLinks.id });

  return { id: row!.id, token, expiresAt };
}

// 이미 보낸 링크를 죽이는 건 강사가 직접 할 때만 (엑셀을 다시 받아도 자동으로 취소하지 않음)
export async function revokeShareLink(
  scope: Scope,
  linkId: string,
  db: Db = defaultDb,
): Promise<void> {
  const [link] = await db
    .select({ studentId: shareLinks.studentId })
    .from(shareLinks)
    .where(eq(shareLinks.id, linkId))
    .limit(1);
  if (!link) {
    notFound();
  }
  await assertStudent(scope, link.studentId, db);

  const [student] = await db
    .select({ branchId: students.branchId })
    .from(students)
    .where(eq(students.id, link.studentId))
    .limit(1);

  await db
    .update(shareLinks)
    .set({ revokedAt: new Date() })
    .where(eq(shareLinks.id, linkId));

  await audit(db, {
    actorStaffId: scope.staffId,
    action: "share.revoke",
    targetType: "share_link",
    targetId: linkId,
    branchId: student?.branchId,
  });
}
