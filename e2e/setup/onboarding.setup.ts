import { test as setup, expect } from "@playwright/test";
import { requireCredentials } from "../helpers/env";
import { signIn } from "../helpers/app";
import { TEST_BOAT } from "../helpers/env";

/**
 * New-user journey: sign in for the first time, walk every onboarding step,
 * land in the chat, and save the signed-in session for the other tests.
 */
setup("new user signs in and completes onboarding", async ({ page }) => {
  requireCredentials();
  await signIn(page);

  // Step 0: welcome
  await expect(page).toHaveURL(/\/onboarding/, { timeout: 30_000 });
  await expect(page.getByRole("heading", { name: "Welcome to NautIQ" })).toBeVisible();
  // The button can be painted before the page is interactive, so retry the click
  await expect(async () => {
    await page.getByRole("button", { name: /get started/i }).click({ timeout: 2_000 });
    await expect(page.getByRole("heading", { name: /tell us about your boat/i })).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 20_000 });

  // Step 1: boat details
  await page.getByPlaceholder("e.g. Sea Breeze").fill(TEST_BOAT);
  await page.locator("select").first().selectOption("Keeler Yacht");
  await page.getByRole("button", { name: /create my boat/i }).click();

  // Step 2: systems and components seeded from templates
  await expect(page.getByRole("heading", { name: `${TEST_BOAT} is ready!` })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(/systems created/i)).toBeVisible();
  await page.getByRole("button", { name: /set up inventory/i }).click();

  // Step 3: suggested spares (critical ones are pre-selected)
  await expect(page.getByRole("heading", { name: /build your inventory/i })).toBeVisible();
  await page.getByRole("button", { name: /^add \d+ items|^continue/i }).click();

  // Step 4: fuel and engine hours
  await expect(page.getByRole("heading", { name: /fuel & engine hours/i })).toBeVisible({ timeout: 30_000 });
  await page.getByPlaceholder("e.g. 200").fill("120");
  await page.getByPlaceholder(/e\.g\. 1381/).fill("500");
  await page.getByRole("button", { name: /^continue/i }).click();

  // Step 5: notification preferences
  await expect(page.getByRole("heading", { name: /stay informed/i })).toBeVisible();
  await page.getByRole("button", { name: /save & continue/i }).click();

  // Step 6: feature tour
  await expect(page.getByRole("heading", { name: /here's what you can do/i })).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: /almost done/i }).click();

  // Step 7: done
  await expect(page.getByRole("heading", { name: /you're all set/i })).toBeVisible();
  await page.getByRole("button", { name: /open nautiq/i }).click();
  await expect(page).toHaveURL(/\/chat/, { timeout: 30_000 });
  await expect(page.locator("header").getByText(TEST_BOAT)).toBeVisible();

  await page.context().storageState({ path: "e2e/.auth/user.json" });
});
