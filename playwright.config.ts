import { defineConfig, devices } from "@playwright/test";

/**
 * NautIQ end-to-end tests. See e2e/README.md.
 *
 * Runs against a deployed app (preview.nautiq.cloud by default) with a
 * throwaway test account given in E2E_EMAIL / E2E_PASSWORD. The account must
 * be brand new: the setup step walks through onboarding, and the last step
 * deletes the account through Settings.
 */
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "https://preview.nautiq.cloud";
const bypass = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL,
    ...devices["Pixel 7"],
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    extraHTTPHeaders: bypass
      ? { "x-vercel-protection-bypass": bypass, "x-vercel-set-bypass-cookie": "true" }
      : undefined,
    launchOptions: {
      executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH ?? undefined,
    },
  },
  projects: [
    { name: "public", testMatch: /e2e\/public\/.*\.spec\.ts/ },
    {
      name: "setup",
      testMatch: /setup\/onboarding\.setup\.ts/,
      teardown: "cleanup",
    },
    {
      name: "app",
      testMatch: /e2e\/app\/.*\.spec\.ts/,
      dependencies: ["setup"],
      use: { storageState: "e2e/.auth/user.json" },
    },
    {
      name: "cleanup",
      testMatch: /setup\/cleanup\.teardown\.ts/,
      use: { storageState: "e2e/.auth/user.json" },
    },
  ],
});
