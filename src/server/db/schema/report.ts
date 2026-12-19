import {
  boolean,
  check,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { app } from "./schema";
import { staff } from "./org";
import { students } from "./roster";
import { feedbackDrafts } from "./feedback";
import { mediaAssets } from "./media";

// 기본 규칙(media-selection)과 다를 때만 행이 생김
export const reportMedia = app.table(
  "report_media",
  {
    feedbackDraftId: uuid("feedback_draft_id")
      .notNull()
      .references(() => feedbackDrafts.id, { onDelete: "cascade" }),
    mediaAssetId: uuid("media_asset_id")
      .notNull()
      .references(() => mediaAssets.id, { onDelete: "cascade" }),
    included: boolean("included").notNull(),
    updatedBy: uuid("updated_by").references(() => staff.id, {
      onDelete: "set null",
    }),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.feedbackDraftId, t.mediaAssetId] })],
);

// token_hash만 저장. 원문 토큰은 발급 시 한 번만 돌려줌
export const shareLinks = app.table(
  "share_links",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    targetType: text("target_type").notNull(),
    targetId: uuid("target_id").notNull(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdBy: uuid("created_by").references(() => staff.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    check(
      "share_links_target_type_valid",
      sql`${t.targetType} in ('weekly', 'monthly')`,
    ),
  ],
);

// IP, 기기 정보 저장 안 함
export const shareViews = app.table("share_views", {
  id: uuid("id").primaryKey().defaultRandom(),
  shareLinkId: uuid("share_link_id")
    .notNull()
    .references(() => shareLinks.id, { onDelete: "cascade" }),
  viewedAt: timestamp("viewed_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});
