import { test, expect, type Page } from "@playwright/test";
import { RUN } from "../helpers/env";
import { open } from "../helpers/app";

test.describe.configure({ mode: "serial" });

const name = `E2E pump ${RUN}`;
const work = `E2E service ${RUN}`;
let anodesBefore = 0;

async function openComponent(page: Page) {
  await expect(async () => {
    await open(page, "/maintenance?status=all");
    await page.getByRole("link", { name, exact: true }).click({ timeout: 5_000 });
    await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible({ timeout: 10_000 });
  }).toPass({ timeout: 45_000 });
  await page.waitForLoadState("networkidle").catch(() => {});
}

test("add a component with service intervals", async ({ page }) => {
  await open(page, "/maintenance?status=all");
  await page.getByRole("button", { name: "+ Add" }).click();
  await expect(page.getByRole("heading", { name: "Add component" })).toBeVisible();
  await page.getByPlaceholder("e.g. Raw water impeller").fill(name);
  await page.getByPlaceholder("e.g. Raw water impeller").press("Tab");
  // The name triggers an AI interval suggestion; let it land before filling the intervals
  await expect(page.getByText(/AI suggested intervals/i)).toBeVisible({ timeout: 45_000 });
  await page.getByPlaceholder(/select or type a new system/i).click();
  await page.getByRole("listitem").getByText("Engine", { exact: true }).click();
  await page.getByRole("group", { name: /service interval/i }).getByRole("spinbutton").nth(1).fill("6");
  await page.getByPlaceholder("e.g. 200").fill("100");
  await page.getByRole("button", { name: "Create component" }).click();
  await expect(page.getByRole("heading", { name: "Add component" })).toBeHidden({ timeout: 30_000 });
  await expect(page.getByRole("link", { name, exact: true })).toBeVisible({ timeout: 30_000 });
});

test("log maintenance with cost and a part used", async ({ page }) => {
  await openComponent(page);
  await page.getByRole("button", { name: "Log Maintenance" }).click();
  await expect(page.getByRole("heading", { name: "Log Maintenance", level: 2 })).toBeVisible();
  await page.getByPlaceholder("e.g. Replaced impeller").fill(work);
  await page.getByPlaceholder("0.00").fill("45");
  const itemSelect = page.locator('select[name="inventory_item_id"]');
  const label = (await itemSelect.locator("option", { hasText: "Zinc anodes" }).textContent()) ?? "";
  anodesBefore = Number(label.match(/\((\d+) ea\)/)?.[1]);
  expect(anodesBefore).toBeGreaterThan(0);
  await itemSelect.selectOption({ label });
  await page.getByRole("button", { name: "Save maintenance record" }).click();
  await expect(page.getByText(work).first()).toBeVisible({ timeout: 30_000 });
  // A fresh service inside both intervals makes the component healthy
  await expect(async () => {
    await open(page, "/maintenance?status=ok");
    await expect(page.getByRole("link", { name, exact: true })).toBeVisible({ timeout: 5_000 });
  }).toPass({ timeout: 40_000 });
  await open(page, "/maintenance?status=overdue");
  await expect(page.getByRole("link", { name, exact: true })).toHaveCount(0);
});

test("part used comes off inventory stock", async ({ page }) => {
  await open(page, "/inventory");
  // The service used one zinc anode
  const row = page.locator("li, article, div")
    .filter({ has: page.getByRole("link", { name: "Edit Zinc anodes" }) })
    .last();
  await expect(row).toContainText(new RegExp(`(?<!\\d)${anodesBefore - 1} ea`));
});

test("edit a component (auto-saves)", async ({ page }) => {
  await openComponent(page);
  await page.getByRole("button", { name: `Edit ${name}` }).click();
  const dialog = page.getByRole("dialog", { name: `Edit ${name}` });
  const notes = dialog.locator('textarea[name="notes"]');
  await notes.fill(`Edited by e2e ${RUN}`);
  await dialog.getByRole("button", { name: "Done", exact: true }).click();
  await expect(dialog).toHaveCount(0, { timeout: 20_000 });
  await openComponent(page);
  await page.getByRole("button", { name: `Edit ${name}` }).click();
  await expect(notes).toHaveValue(`Edited by e2e ${RUN}`);
});

test("delete a component", async ({ page }) => {
  await openComponent(page);
  await page.getByRole("button", { name: `Edit ${name}` }).click();
  await page.getByRole("button", { name: "Delete component" }).click();
  await page.getByRole("button", { name: "Yes, delete" }).click();
  await expect(page).toHaveURL(/\/maintenance\?status=all/, { timeout: 30_000 });
  await open(page, "/maintenance?status=all");
  await expect(page.getByRole("link", { name, exact: true })).toHaveCount(0);
});
