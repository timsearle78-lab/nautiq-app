import { test as teardown, expect } from "@playwright/test";
import { open } from "../helpers/app";

// Deletes the throwaway test account (and its boat, trips, inventory and photos)
// through Settings, the same way a real user would.
teardown("delete the test account", async ({ page }) => {
  await open(page, "/settings");
  await page.getByRole("button", { name: "Delete my account" }).click();
  await page.getByPlaceholder("DELETE MY ACCOUNT").fill("DELETE MY ACCOUNT");
  await page.getByRole("button", { name: "Delete account", exact: true }).click();
  await expect(page).toHaveURL(/\/login/, { timeout: 30_000 });
});
