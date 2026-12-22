import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./tests/unit/setup.ts"],
    include: [
      "tests/unit/**/*.test.{ts,tsx}",
      "tests/acceptance/**/*.test.ts",
      "packages/**/test/**/*.test.ts",
    ],
    coverage: {
      provider: "v8",
      reporter: ["text", "json", "html"],
      // Logic is measured here. Components, pages and the browser-only DuckDB loader are exercised
      // by the Playwright suite (which cannot report coverage into this run), so they are left out.
      include: ["src/lib/**/*.ts", "src/app/api/**/*.ts", "packages/*/src/**/*.ts"],
      exclude: ["**/*.d.ts", "src/lib/data/duckdb.ts", "src/lib/use-dataset.ts", "packages/*/src/types.ts"],
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      "@moatlab/flow-metrics": path.resolve(__dirname, "./packages/flow-metrics/src/index.ts"),
    },
  },
});
