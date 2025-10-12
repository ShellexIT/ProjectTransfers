// ESLint v9 flat config (ESM via .mjs to avoid Node warning)
import js from "@eslint/js";
import globals from "globals";

export default [
  {
    ignores: ["node_modules/**", "coverage/**", "dist/**", "eslint.config.mjs"],
  },
  js.configs.recommended,
  {
    languageOptions: {
      ecmaVersion: 2021,
      sourceType: "commonjs",
      globals: globals.node,
    },
    linterOptions: {
      reportUnusedDisableDirectives: true,
    },
    rules: {
      // Allow unused Express error-handler param `next`, and conventional `_` placeholders
      "no-unused-vars": ["error", { argsIgnorePattern: "^_+|^next$" }],
    },
  },
  {
    files: ["tests/**/*.js"],
    languageOptions: {
      globals: globals.vitest,
    },
  },
  {
    files: ["vitest.config.js"],
    languageOptions: {
      sourceType: "module",
    },
  },
];
