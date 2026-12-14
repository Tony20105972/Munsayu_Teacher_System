import { pgSchema } from "drizzle-orm/pg-core";

export const app = pgSchema("app");

// Phase 0에는 비어 있음. 이후 Phase에서 모듈별 스키마를 여기서 재내보낸다.
// 예: export * from "./org";
