import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "src/server/db/schema/index.ts",
  out: "drizzle",
  dialect: "postgresql",
  schemaFilter: ["app"],
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
});
