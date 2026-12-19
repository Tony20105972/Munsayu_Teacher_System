import { index, jsonb, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { app } from "./schema";
import { staff } from "./org";

// summary: PII(이름, 이메일, 전화번호) 넣지 않음. id와 바뀐 필드 이름, 전후 값 정도만
export const auditLogs = app.table(
  "audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    actorStaffId: uuid("actor_staff_id").references(() => staff.id, {
      onDelete: "set null",
    }),
    action: text("action").notNull(),
    targetType: text("target_type").notNull(),
    targetId: uuid("target_id"),
    branchId: uuid("branch_id"),
    summary: jsonb("summary").notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("audit_logs_target_idx").on(t.targetType, t.targetId),
    index("audit_logs_created_at_idx").on(t.createdAt.desc()),
  ],
);
