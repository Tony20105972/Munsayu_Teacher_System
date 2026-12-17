import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
      "server-only": path.resolve(__dirname, "vitest.server-only-stub.ts"),
    },
  },
  test: {
    passWithNoTests: true,
    env: {
      SKIP_ENV_VALIDATION: "1",
      REPORT_BASE_URL: "http://localhost:3000/r/",
    },
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          environment: "node",
          include: ["src/**/*.test.ts"],
          // PGlite(WASM) 첫 기동이 CI에서 5초를 넘기는 일이 있어 넉넉히 (2026-12-14 PR #10에서 test-db.test.ts 7.2초로 실패)
          testTimeout: 20_000,
        },
      },
      {
        extends: true,
        test: {
          name: "guards",
          environment: "node",
          include: ["tests/guards/**/*.test.ts"],
        },
      },
    ],
  },
});
