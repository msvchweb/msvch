import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "workers/**/node_modules/**",
    "workers/**/.wrangler/**",
    "workers/**/dist/**",
    ".taste-skill/**",
    // Unmodified design-taste assets; the framework adapter is linted separately.
    "public/assets/showcase-taste/motion/**",
    "public/assets/showcase-taste/moments/**",
  ]),
]);

export default eslintConfig;
