import { test, expect } from "@playwright/test";
import { RUN, TEST_BOAT } from "../helpers/env";
import { open } from "../helpers/app";

test.describe.configure({ mode: "serial" });

test("switch to dark mode and back", async ({ page }) => {
  await open(page, "/settings");
  await page.getByRole("button", { name: "Dark", exact: true }).click();
  await expect(page.getByText("Dark mode — optimised for low light")).toBeVisible();
  await open(page, "/settings");
  await expect(page.getByText("Dark mode — optimised for low light")).toBeVisible();
  await page.getByRole("button", { name: "Light", exact: true }).click();
  await expect(page.getByText("Light mode — standard display")).toBeVisible();
});

test("hide and show the greeting card", async ({ page }) => {
  await open(page, "/settings");
  const hide = page.getByRole("button", { name: "Hide", exact: true }).first();
  const show = page.getByRole("button", { name: "Show", exact: true }).first();
  await hide.click();
  await expect(page.getByText(/greeting card is hidden/i)).toBeVisible();
  await show.click();
  await expect(page.getByText("Greeting card is shown on the Home page")).toBeVisible();
});

test("notification email is read-only and preferences auto-save", async ({ page }) => {
  await open(page, "/settings");
  const email = page.getByRole("textbox").filter({ hasText: "" }).and(page.locator('input[type="email"], input[readonly]')).first();
  await expect(email).not.toBeEditable();

  // Unsubscribing keeps the throwaway account from ever being emailed
  const unsub = page.getByRole("checkbox", { name: /unsubscribe from all emails/i });
  if (!(await unsub.isChecked())) await unsub.check();
  await page.getByRole("button", { name: "Done", exact: true }).last().click();
  await expect(page.getByText("Saved").first()).toBeVisible({ timeout: 20_000 });
  await open(page, "/settings");
  await expect(page.getByRole("checkbox", { name: /unsubscribe from all emails/i })).toBeChecked();
});

test("edit the boat (auto-saves)", async ({ page }) => {
  const description = `Test boat description ${RUN}`;
  await open(page, "/settings");
  await page.getByRole("button", { name: `Edit ${TEST_BOAT}` }).click();
  await expect(page.getByRole("heading", { name: `Edit — ${TEST_BOAT}` })).toBeVisible();
  await page.getByPlaceholder("e.g. 10.5").fill("9.5");
  await page.getByPlaceholder(/describe your boat/i).fill(description);
  // Auto-save shows "Saved" in the sheet header; then close the sheet
  await page.waitForTimeout(1500);
  await expect(page.getByText("Saved", { exact: true }).first()).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await expect(page.getByRole("heading", { name: `Edit — ${TEST_BOAT}` })).toBeHidden({ timeout: 20_000 });
  await open(page, "/settings");
  await page.getByRole("button", { name: `Edit ${TEST_BOAT}` }).click();
  await expect(page.getByPlaceholder("e.g. 10.5")).toHaveValue("9.5");
  await expect(page.getByPlaceholder(/describe your boat/i)).toHaveValue(description);
});

test("create, open and revoke a co-owner invite link", async ({ page, browser }) => {
  await open(page, "/settings");
  await page.getByRole("button", { name: `Edit ${TEST_BOAT}` }).click();
  await page.getByRole("button", { name: /co-owners/i }).click();
  await page.getByRole("button", { name: `Generate invite link for ${TEST_BOAT}` }).click();
  const link = page.getByText(/\/invite\/[A-Za-z0-9_-]+/);
  await expect(link).toBeVisible({ timeout: 20_000 });
  const url = new URL((await link.textContent())!.trim());

  // Someone signed out is asked to sign in first
  const guest = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const g = await guest.newPage();
  await g.goto(url.pathname);
  await expect(g.getByRole("heading", { name: "Sign in to accept" })).toBeVisible({ timeout: 20_000 });
  await guest.close();

  // A signed-in user sees the boat to join (not accepted here)
  const viewer = await page.context().newPage();
  await viewer.goto(url.pathname);
  await expect(viewer.getByRole("heading", { name: `Join ${TEST_BOAT}` })).toBeVisible({ timeout: 20_000 });

  await page.getByRole("button", { name: "Revoke" }).click();
  await expect(page.getByRole("button", { name: `Generate invite link for ${TEST_BOAT}` })).toBeVisible({ timeout: 20_000 });

  // A revoked link no longer works
  await viewer.goto(url.pathname);
  await expect(viewer.getByRole("heading", { name: "Invite invalid" })).toBeVisible({ timeout: 20_000 });
  await viewer.close();
});
