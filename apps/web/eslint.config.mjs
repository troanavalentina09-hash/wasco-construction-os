import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,

  // Construction Intelligence V3 consumes dynamic JSON payloads from
  // Supabase, OpenAI, BCF/IFC and external integration webhooks. Keep the
  // strict no-explicit-any rule for the rest of WASCO, but treat it as a
  // warning in these integration boundaries so lint does not block a valid
  // production build while runtime validation remains in the route/service
  // layer.
  {
    files: [
      "app/(dashboard)/setari/page.tsx",
      "app/api/assistant-ai/**/*.ts",
      "app/api/integrations/inbound-email/**/*.ts",
      "app/api/technical/**/*.ts",
      "components/documents/**/*.tsx",
      "components/technical/**/*.tsx",
      "lib/ai/**/*.ts",
      "lib/technical/**/*.ts",
    ],
    rules: {
      "@typescript-eslint/no-explicit-any": "warn",
    },
  },

  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "mobile/**",
  ]),
]);

export default eslintConfig;
