import { test, expect } from "@playwright/test";
import { RUN } from "../helpers/env";
import { open } from "../helpers/app";

test.describe.configure({ mode: "serial" });

const note = `E2E trip ${RUN}`;

test("log a trip with crew and POB", async ({ page }) => {
  await open(page, "/trips");
  await page.getByRole("button", { name: "+ Add" }).click();
  await expect(page.getByRole("heading", { name: "Log Trip" })).toBeVisible();

  await page.getByPlaceholder(/e\.g\. 2\.5/).fill("2.5");
  await page.getByPlaceholder(/where you went/i).fill(note);
  await page.getByPlaceholder(/type a first name/i).fill("Alice");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByRole("button", { name: "Remove Alice" })).toBeVisible();
  await page.getByPlaceholder("e.g. 3").fill("3");

  await page.getByRole("button", { name: "Save Trip" }).click();
  await expect(page.getByRole("heading", { name: "Log Trip" })).toBeHidden({ timeout: 30_000 });
  await expect(page.getByText(note).first()).toBeVisible();
  await expect(page.getByText(/POB 3/).first()).toBeVisible();
  await expect(page.getByText(/Crew: .*Alice/).first()).toBeVisible();
  await expect(page.getByText(/[1-9]\d* total/).first()).toBeVisible();
});

test("crew name is offered next time", async ({ page }) => {
  await open(page, "/trips");
  await expect(page.getByText(note).first()).toBeVisible();
  await expect(async () => {
    await page.getByRole("button", { name: "+ Add" }).click();
    await expect(page.getByRole("heading", { name: "Log Trip" })).toBeVisible({ timeout: 3_000 });
  }).toPass({ timeout: 20_000 });
  // Names come from an API call after the sheet opens
  await expect(page.getByRole("button", { name: "Alice", exact: true })).toBeVisible({ timeout: 20_000 });
  await page.keyboard.press("Escape");
});

test("edit a trip", async ({ page }) => {
  await open(page, "/trips");
  await page.getByRole("button", { name: "Edit trip" }).first().click();
  await expect(page.getByRole("heading", { name: "Edit Trip" })).toBeVisible();
  await page.locator('textarea[name="notes"]').fill(`${note} edited`);
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText(`${note} edited`)).toBeVisible({ timeout: 30_000 });
});

test("trip engine hours show on the health page", async ({ page }) => {
  await open(page, "/health");
  await expect(page.getByText(/[1-9]\d*h( \d+m)? engine hours/).first()).toBeVisible();
});

test("delete a trip", async ({ page }) => {
  await open(page, "/trips");
  const before = await page.getByRole("button", { name: "Edit trip" }).count();
  await page.getByRole("button", { name: /delete trip/i }).first().click();
  await page.getByRole("button", { name: "Yes", exact: true }).click();
  await expect(page.getByRole("button", { name: "Edit trip" })).toHaveCount(before - 1, { timeout: 30_000 });
});
