import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 90_000,
  expect: { timeout: 10_000 },
  workers: 2,
  reporter: "list",
  webServer: process.env.BASE_URL ? undefined : { command: "npm run start", url: "http://localhost:3000/api/health", reuseExistingServer: true },
  use: {
    actionTimeout: 10_000,
    navigationTimeout: 20_000,
    baseURL: process.env.BASE_URL ?? "http://localhost:3000",
    timezoneId: "Asia/Kolkata",
    trace: "retain-on-failure",
    launchOptions: { executablePath: process.env.CHROME_PATH },
  },
});
