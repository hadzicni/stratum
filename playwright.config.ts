import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

if (existsSync(".env")) {
  process.loadEnvFile(".env");
}

// Next to the development server, which can keep running.
const URL = "http://localhost:3100";

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // One for each core, instead of only half of them.
  workers: process.env.CI ? 4 : undefined,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    ...devices["Desktop Chrome"],
    baseURL: URL,
    trace: "retain-on-failure",
    // What moves is not what these tests are about, and only makes them slower.
    contextOptions: { reducedMotion: "reduce" },
  },
  webServer: {
    command: "node tests/e2e/start.mts",
    url: `${URL}/api/health`,
    stdout: "pipe",
    env: { PORT: "3100", BETTER_AUTH_URL: URL },
  },
});
