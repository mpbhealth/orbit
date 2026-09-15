import { createRequire } from "node:module";
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// eslint-config-next asks eslint-plugin-react to "detect" the React version, and
// that path calls context.getFilename(), which ESLint 10 removed — it throws while
// loading the first react/* rule. Resolve the version here so it never detects.
const reactVersion = createRequire(import.meta.url)("react/package.json").version;

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    settings: { react: { version: reactVersion } },
    rules: {
      "@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_" }],
      "@typescript-eslint/no-explicit-any": "warn",
    },
  },
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "dist-a2vps/**",
  ]),
]);
