import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["test/**/*.test.ts"],
    env: { TZ: "UTC" },
    testTimeout: 30_000,
    coverage: {
      provider: "v8",
      include: ["src/**"],
      exclude: ["src/cli/main.ts"],
      reporter: ["text-summary"],
      thresholds: { statements: 98, branches: 93, functions: 99, lines: 99 },
    },
  },
});
