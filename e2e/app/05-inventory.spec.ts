import { test, expect, type Page } from "@playwright/test";
import { RUN } from "../helpers/env";
import { open } from "../helpers/app";

test.describe.configure({ mode: "serial" });

const item = `E2E shackle ${RUN}`;

/** The list row for the test item (holds its Edit/Delete/Update controls). */
const row = (page: Page) =>
  page.locator("li, article, div")
    .filter({ has: page.getByRole("link", { name: `Edit ${item}` }) })
    .filter({ has: page.getByRole("button", { name: "Update" }) })
    .last();

/** Status badges on list rows (not the filter tiles, which are buttons). */
const badge = (page: Page, label: string) =>
  page.locator(`xpath=//*[normalize-space(text())='${label}'][not(ancestor::button)]`);

/** Tap a status tile until the list is filtered by it (taps before hydration are lost). */
async function pressTile(page: Page, name: RegExp) {
  const tile = page.getByRole("button", { name });
  await expect(async () => {
    await tile.click();
    await expect(tile).toHaveAttribute("aria-pressed", "true", { timeout: 2_000 });
  }).toPass({ timeout: 20_000 });
}

async function stock(page: Page, mode: "Add" | "Use" | "Set", qty: number) {
  const r = row(page);
  await r.getByRole("combobox").last().selectOption(mode);
  const qtyBox = r.getByRole("spinbutton").first();
  await qtyBox.fill(String(qty));
  // The floating "Top" button can sit over the last row's Update button on a phone
  // (see ScrollToTop), so submit from the quantity box instead of tapping Update.
  await qtyBox.press("Enter");
  await expect(r.getByText("Updated")).toBeVisible({ timeout: 20_000 });
  // Known bug: the list keeps the old quantity until reload (see the test.fail below)
  await open(page, "/inventory");
}

test("add an inventory item", async ({ page }) => {
  await open(page, "/inventory");
  await page.getByRole("button", { name: "+ Add" }).click();
  await expect(page.getByRole("heading", { name: "Add inventory item" })).toBeVisible();
  await page.getByPlaceholder("Fuel filter").fill(item);
  await page.getByRole("spinbutton").nth(0).fill("5");
  await page.getByRole("spinbutton").nth(1).fill("2");
  await page.locator("select").filter({ hasText: "ea (each)" }).first().selectOption({ label: "ea (each)" });
  await page.getByPlaceholder("Starboard locker").fill("Port locker");
  await page.getByRole("button", { name: "Add item" }).click();
  await expect(page.getByRole("heading", { name: "Add inventory item" })).toBeHidden({ timeout: 30_000 });
  await expect(row(page)).toContainText(/(?<!\d)5 ea/);
});

test("use stock and see it as low", async ({ page }) => {
  await open(page, "/inventory");
  await stock(page, "Use", 4);
  await expect(row(page)).toContainText(/(?<!\d)1 ea/, { timeout: 20_000 });
  await pressTile(page, /^LOW \d+/);
  await expect(page.getByRole("link", { name: item, exact: true })).toBeVisible();
  // Only low items are listed: no row carries the OK badge
  await expect(badge(page, "OK")).toHaveCount(0);
});

test("add and set stock", async ({ page }) => {
  await open(page, "/inventory");
  await stock(page, "Add", 2);
  await expect(row(page)).toContainText(/(?<!\d)3 ea/, { timeout: 20_000 });
  await stock(page, "Set", 10);
  await expect(row(page)).toContainText(/(?<!\d)10 ea/, { timeout: 20_000 });
  await pressTile(page, /^STOCKED \d+/);
  await expect(page.getByRole("link", { name: item, exact: true })).toBeVisible();
  await expect(badge(page, "LOW")).toHaveCount(0);
});

test("stock change shows without reloading", async ({ page }) => {
  test.fail(true, "Known bug: StockAdjustForm saves but the list keeps the old quantity until the page reloads");
  await open(page, "/inventory");
  const r = row(page);
  await r.getByRole("combobox").last().selectOption("Add");
  await r.getByRole("spinbutton").first().fill("1");
  await r.getByRole("spinbutton").first().press("Enter");
  await expect(r).toContainText(/(?<!\d)11 ea/, { timeout: 10_000 });
  // Keep later tests on 10
  await open(page, "/inventory");
  await stock(page, "Set", 10);
});

test("search inventory", async ({ page }) => {
  await open(page, "/inventory");
  await page.getByRole("searchbox", { name: "Search inventory" }).fill("shackle");
  await expect(page.getByRole("link", { name: item, exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Flares", exact: true })).toHaveCount(0);
});

test("edit an item (auto-saves)", async ({ page }) => {
  await open(page, "/inventory");
  await page.getByRole("link", { name: `Edit ${item}` }).click();
  await expect(page.getByRole("heading", { name: "Edit item" })).toBeVisible();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.getByPlaceholder("Starboard locker").fill("Lazarette");
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await expect(page).toHaveURL(/\/inventory(\?|$)/, { timeout: 30_000 });
  await page.getByRole("link", { name: `Edit ${item}` }).click();
  await expect(page.getByPlaceholder("Starboard locker")).toHaveValue("Lazarette");
});

test("delete an item", async ({ page }) => {
  await open(page, "/inventory");
  await row(page).getByRole("button", { name: `Delete ${item}` }).click();
  await page.getByRole("button", { name: "Yes", exact: true }).click();
  await expect(page.getByRole("link", { name: item, exact: true })).toHaveCount(0, { timeout: 30_000 });
});

test("import page offers file upload", async ({ page }) => {
  await open(page, "/inventory/import");
  await expect(page.locator('input[type="file"]').first()).toBeAttached();
});
