import { test, expect, type Page } from "@playwright/test";
import { RUN } from "../helpers/env";
import { open } from "../helpers/app";

test.describe.configure({ mode: "serial" });

const soon = `E2E watch soon ${RUN}`;
const later = `E2E watch later ${RUN}`;
const edited = `${soon} edited`;

async function addWatchItem(page: Page, text: string, period: string) {
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Add to watch list" })).toBeVisible();
  await page.getByPlaceholder("e.g. Safety line lashing wearing thin").fill(text);
  await page.getByRole("radio", { name: period }).check();
  await page.getByRole("button", { name: "Add to watch list" }).click();
  await expect(page.getByRole("heading", { name: "Add to watch list" })).toBeHidden({ timeout: 30_000 });
  await expect(page.getByText(text, { exact: true })).toBeVisible();
}

test("add watch list items", async ({ page }) => {
  await open(page, "/maintenance");
  await addWatchItem(page, later, "Future");
  await addWatchItem(page, soon, "This week");
});

test("watch list is sorted by target period", async ({ page }) => {
  await open(page, "/maintenance");
  const items = await page.locator("main p").allTextContents();
  const a = items.indexOf(soon);
  const b = items.indexOf(later);
  expect(a).toBeGreaterThanOrEqual(0);
  expect(b).toBeGreaterThan(a);
});

test("edit a watch item (auto-saves)", async ({ page }) => {
  await open(page, "/maintenance");
  const row = page.locator("div, li").filter({ has: page.getByText(soon, { exact: true }) })
    .filter({ has: page.getByRole("button", { name: "Edit watch item" }) }).last();
  await row.getByRole("button", { name: "Edit watch item" }).click();
  await expect(page.getByRole("heading", { name: "Edit watch item" })).toBeVisible();
  await page.getByPlaceholder("e.g. Safety line lashing wearing thin").fill(edited);
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Edit watch item" })).toBeHidden({ timeout: 30_000 });
  await open(page, "/maintenance");
  await expect(page.getByText(edited, { exact: true })).toBeVisible();
});

test("resolve a watch item by logging maintenance", async ({ page }) => {
  await open(page, "/maintenance");
  const row = page.locator("div, li").filter({ has: page.getByText(edited, { exact: true }) })
    .filter({ has: page.getByRole("button", { name: "Mark done" }) }).last();
  await row.getByRole("button", { name: "Mark done" }).click();
  await expect(page.getByText("Resolving watch item")).toBeVisible();
  await page.locator("select").filter({ hasText: "Select a component" }).selectOption({ label: "Antifoul" });
  await page.getByRole("button", { name: "Mark done & log maintenance" }).click();
  await expect(page.getByText("Resolving watch item")).toBeHidden({ timeout: 30_000 });
  await expect(page.getByText(edited, { exact: true })).toHaveCount(0, { timeout: 15_000 });

  // The work shows in the component's history
  await expect(async () => {
    await open(page, "/maintenance?status=all");
    await page.getByRole("link", { name: "Antifoul", exact: true }).click({ timeout: 5_000 });
    await expect(page.getByRole("heading", { name: "Antifoul", level: 1 })).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText(edited).first()).toBeVisible({ timeout: 10_000 });
  }).toPass({ timeout: 60_000 });
});

test("delete a watch item", async ({ page }) => {
  await open(page, "/maintenance");
  const row = page.locator("div, li").filter({ has: page.getByText(later, { exact: true }) })
    .filter({ has: page.getByRole("button", { name: "Delete watch item" }) }).last();
  await row.getByRole("button", { name: "Delete watch item" }).click();
  await page.getByRole("button", { name: /^yes/i }).first().click();
  await expect(page.getByText(later, { exact: true })).toBeHidden({ timeout: 30_000 });
});
