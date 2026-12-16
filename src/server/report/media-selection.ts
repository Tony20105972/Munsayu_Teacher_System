import "server-only";
import { and, asc, eq, isNull, or } from "drizzle-orm";
import { notFound } from "next/navigation";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import type { Scope } from "@/server/auth/types";
import { audit } from "@/server/audit";
import { db as defaultDb } from "@/server/db/client";
import { mediaAssets, reportMedia } from "@/server/db/schema";
import { loadDraftContext } from "@/server/feedback/actions";
import { createSignedUrls } from "@/server/media/storage";
import type { CorrectionStage } from "@/server/media/matrix";

type Db = PgDatabase<PgQueryResultHKT>;

export type ReportMediaItem = {
  assetId: string;
  kind: "correction" | "worksheet" | "board" | "other";
  stage: CorrectionStage | null;
  thumbUrl: string | null;
  included: boolean;
  source: "default" | "override";
};

// 기본 규칙: 그 학생의 첨삭본 전부 + 그 반 전체(studentId 없음) 판서, 활동지
export function defaultIncluded(
  asset: { kind: string; studentId: string | null },
  studentId: string,
): boolean {
  if (asset.kind === "correction") {
    return asset.studentId === studentId;
  }
  if (asset.kind === "board" || asset.kind === "worksheet") {
    return asset.studentId === null;
  }
  return false;
}

export async function listReportMedia(
  scope: Scope,
  draftId: string,
  db: Db = defaultDb,
): Promise<ReportMediaItem[]> {
  const ctx = await loadDraftContext(scope, draftId, db);

  const assets = await db
    .select()
    .from(mediaAssets)
    .where(
      and(
        eq(mediaAssets.classWeekId, ctx.week.id),
        isNull(mediaAssets.archivedAt),
        or(
          isNull(mediaAssets.studentId),
          eq(mediaAssets.studentId, ctx.studentId),
        ),
      ),
    )
    .orderBy(asc(mediaAssets.createdAt));

  const overrides = await db
    .select()
    .from(reportMedia)
    .where(eq(reportMedia.feedbackDraftId, draftId));
  const overrideByAsset = new Map(
    overrides.map((o) => [o.mediaAssetId, o.included]),
  );

  const signed = await createSignedUrls(assets.map((a) => a.keyThumb));

  return assets.map((asset) => {
    const override = overrideByAsset.get(asset.id);
    return {
      assetId: asset.id,
      kind: asset.kind as ReportMediaItem["kind"],
      stage: asset.stage as CorrectionStage | null,
      thumbUrl: signed[asset.keyThumb] ?? null,
      included: override ?? defaultIncluded(asset, ctx.studentId),
      source: (override === undefined ? "default" : "override") as
        "default" | "override",
    };
  });
}

export async function setReportMedia(
  scope: Scope,
  draftId: string,
  assetId: string,
  included: boolean,
  db: Db = defaultDb,
): Promise<void> {
  const ctx = await loadDraftContext(scope, draftId, db);

  const [asset] = await db
    .select({ id: mediaAssets.id })
    .from(mediaAssets)
    .where(
      and(
        eq(mediaAssets.id, assetId),
        eq(mediaAssets.classWeekId, ctx.week.id),
        or(
          isNull(mediaAssets.studentId),
          eq(mediaAssets.studentId, ctx.studentId),
        ),
      ),
    )
    .limit(1);
  if (!asset) {
    notFound();
  }

  await db
    .insert(reportMedia)
    .values({
      feedbackDraftId: draftId,
      mediaAssetId: assetId,
      included,
      updatedBy: scope.staffId,
    })
    .onConflictDoUpdate({
      target: [reportMedia.feedbackDraftId, reportMedia.mediaAssetId],
      set: { included, updatedBy: scope.staffId, updatedAt: new Date() },
    });

  await audit(db, {
    actorStaffId: scope.staffId,
    action: "report_media.toggle",
    targetType: "media_asset",
    targetId: assetId,
    branchId: ctx.branchId,
  });
}
