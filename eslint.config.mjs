import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import globals from "globals";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "artifacts/**",
    "coverage/**",
    "playwright-report/**",
    "docs/design/mockups/**",
    "drizzle/**",
  ]),
  {
    files: ["scripts/**/*.{js,mjs}", ".claude/**/*.mjs", "*.config.{js,mjs}"],
    languageOptions: { globals: { ...globals.node } },
  },
]);

export default eslintConfig;
