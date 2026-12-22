import { test, expect } from "@playwright/test";
import { trackErrors } from "../helpers/app";
import { TEST_BOAT } from "../helpers/env";

// Every main page opens without a crash and shows its heading.
const pages: [string, RegExp][] = [
  ["/chat", /ask me anything/i],
  ["/trips", /^trips$/i],
  ["/maintenance", /^maintenance$/i],
  ["/maintenance?status=all", /^maintenance$/i],
  ["/inventory", /^inventory$/i],
  ["/inventory/import", /import/i],
  ["/health", /boat health/i],
  ["/costs", /cost tracker/i],
  ["/help", /help & support/i],
  ["/settings", /^settings$/i],
];

for (const [path, heading] of pages) {
  test(`${path} loads`, async ({ page }) => {
    const errors = trackErrors(page);
    const res = await page.goto(path);
    expect(res?.status(), "HTTP status").toBeLessThan(400);
    if (path === "/chat") {
      await expect(page.getByPlaceholder(heading)).toBeVisible();
    } else {
      await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
    }
    await expect(page.locator("header").getByText(TEST_BOAT)).toBeVisible();
    expect(errors, "uncaught page errors").toEqual([]);
  });
}

test("bottom navigation moves between the main tabs", async ({ page }) => {
  await page.goto("/chat");
  const nav = page.getByRole("navigation");
  await nav.getByRole("link", { name: "TRIPS" }).click();
  await expect(page).toHaveURL(/\/trips/);
  await nav.getByRole("link", { name: "MAINTAIN" }).click();
  await expect(page).toHaveURL(/\/maintenance/);
  await nav.getByRole("link", { name: "INVENTORY" }).click();
  await expect(page).toHaveURL(/\/inventory/);
  await nav.getByRole("button", { name: "HOME" }).click();
  await expect(page).toHaveURL(/\/chat/);
});

test("header shows the larger logo and the boat name", async ({ page }) => {
  await page.goto("/chat");
  const logo = page.getByRole("banner").getByRole("img", { name: "NautIQ" });
  await expect(logo).toBeVisible();
  const box = await logo.boundingBox();
  expect(box?.height ?? 0).toBeGreaterThanOrEqual(36);
  await expect(page.getByRole("banner").getByText(TEST_BOAT)).toBeVisible();
});

test("quick actions menu opens", async ({ page }) => {
  await page.goto("/chat");
  await page.getByRole("button", { name: "Quick actions" }).click();
  await expect(page.getByRole("link", { name: /cost/i }).first()).toBeVisible();
});

test("home dashboard tiles link to filtered pages", async ({ page }) => {
  await page.goto("/chat");
  await page.getByRole("link", { name: /maint\. overdue/i }).click();
  await expect(page).toHaveURL(/\/components\?status=overdue/);
  await page.goto("/chat");
  await page.getByRole("link", { name: /critical low/i }).click();
  await expect(page).toHaveURL(/\/inventory\?status=missing/);
});

test("help topics expand", async ({ page }) => {
  await page.goto("/help");
  await page.getByRole("button", { name: "How to log a trip" }).click();
  await expect(page.getByText(/engine hours/i).nth(1)).toBeVisible();
});
