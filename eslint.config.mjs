import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";
import studioBoundaries from "./tooling/eslint-plugin-studio-boundaries.mjs";

export default tseslint.config(
  {
    ignores: ["**/node_modules/**", "**/dist/**", "**/.next/**", "**/.turbo/**", "**/next-env.d.ts"],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: "module",
      globals: { ...globals.node },
    },
    plugins: { "studio-boundaries": studioBoundaries },
    rules: {
      "studio-boundaries/enforce-dag": "error",
      "@typescript-eslint/consistent-type-imports": "error",
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
    },
  },
);
