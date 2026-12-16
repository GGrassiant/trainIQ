import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

const eslintConfig = defineConfig([
  js.configs.recommended,
  ...tseslint.configs.recommended,
  reactHooks.configs.flat.recommended,
  {
    rules: {
      "@typescript-eslint/no-use-before-define": ["error", { functions: true }],
    },
  },
  globalIgnores([
    ".nitro/**",
    ".output/**",
    ".tanstack/**",
    "dist/**",
    "src/routeTree.gen.ts",
  ]),
]);

export default eslintConfig;
