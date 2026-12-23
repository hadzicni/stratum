import { existsSync } from "node:fs";
import { defineConfig } from "vitest/config";

if (existsSync(".env")) {
  process.loadEnvFile(".env");
}

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    include: ["src/**/*.test.ts"],
    globalSetup: "./tests/global-setup.ts",
    // Tests only ever talk to the test database.
    env: { DATABASE_URL: process.env.TEST_DATABASE_URL ?? "" },
  },
});
