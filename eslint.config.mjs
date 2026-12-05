import js from "@eslint/js";
import globals from "globals";
import react from "eslint-plugin-react-x";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

export default [
  {
    ignores: [
      "**/node_modules/**", "**/dist/**", "**/test-results/**", "**/playwright-report/**",
      "**/.wrangler/**", "**/.pulumi/**", ".git/**",
    ],
  },
  {
    ...js.configs.recommended,
    files: ["**/*.{js,jsx,mjs,cjs}"],
    languageOptions: { ecmaVersion: "latest", sourceType: "module" },
    rules: {
      ...js.configs.recommended.rules,
      "no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
    },
  },
  ...tseslint.configs.recommended.map((config) => ({
    ...config,
    files: ["**/*.{ts,tsx}"],
  })),
  {
    files: ["**/*.cjs"],
    languageOptions: { sourceType: "commonjs", globals: globals.node },
  },
  {
    files: [
      "eslint.config.mjs", "**/*.config.{js,mjs,ts}", "scripts/**/*.{js,mjs}",
      "**/tests/**/*.{js,mjs}", "**/*.test.{js,mjs}", "infrastructure/pulumi/**/*.ts",
    ],
    languageOptions: { globals: globals.node },
  },
  {
    files: ["apps/web/src/**/*.{js,jsx}", "apps/web/tests/**/*.{js,mjs}"],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ["apps/web/src/**/*.{jsx,tsx}"],
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: { ecmaFeatures: { jsx: true }, jsxPragma: "React" },
    },
    plugins: { "react-x": react, "@typescript-eslint": tseslint.plugin },
    settings: { "react-x": { version: "18.3.1" } },
    rules: {
      "no-unused-vars": "off",
      "@typescript-eslint/no-unused-vars": ["error", {
        argsIgnorePattern: "^_", varsIgnorePattern: "^_",
      }],
      "react-x/no-missing-key": "error",
      "react-x/no-direct-mutation-state": "error",
      "react-x/no-nested-component-definitions": "error",
    },
  },
  {
    files: ["apps/web/src/**/*.{js,jsx,ts,tsx}"],
    plugins: { "react-hooks": reactHooks },
    rules: {
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "error",
    },
  },
  {
    files: ["services/api/src/**/*.ts"],
    languageOptions: { globals: globals.worker },
  },
];
