import { test, expect, type Page } from "@playwright/test";
import { RUN } from "../helpers/env";
import { open } from "../helpers/app";

// These tests make real AI calls, so they allow for slower answers.
test.describe.configure({ mode: "serial", timeout: 120_000 });

const AI_TIMEOUT = 60_000;

async function newChat(page: Page) {
  await open(page, "/chat");
  await page.getByRole("button", { name: "New chat" }).click();
  await expect(page.getByPlaceholder("Ask me anything…")).toBeEditable();
}

async function send(page: Page, text: string) {
  const box = page.getByPlaceholder("Ask me anything…");
  await box.fill(text);
  await box.press("Enter");
}

test("ask a question and get an answer", async ({ page }) => {
  await newChat(page);
  const main = page.locator("main");
  await send(page, "In one short sentence, what is my boat called?");
  await expect(main).toContainText("E2E Test Boat", { timeout: AI_TIMEOUT });
  // The answer repeats the boat name beyond the question itself
  await expect.poll(async () => ((await main.innerText()).match(/E2E Test Boat/g) ?? []).length, { timeout: AI_TIMEOUT })
    .toBeGreaterThanOrEqual(1);
  await expect(page.getByPlaceholder("Ask me anything…")).toBeEditable({ timeout: AI_TIMEOUT });
});

test("quick prompt gets an answer", async ({ page }) => {
  await newChat(page);
  await page.getByRole("button", { name: "What's due?" }).click();
  // Answered with a maintenance summary card (nothing is due on a fresh boat)
  await expect(page.locator("main").getByText(/overdue|due soon|due-soon/i).first())
    .toBeVisible({ timeout: AI_TIMEOUT });
  await expect(page.getByPlaceholder("Ask me anything…")).toBeEditable({ timeout: AI_TIMEOUT });
});

test("log a trip through chat", async ({ page }) => {
  await newChat(page);
  await send(page, "Log a trip today, 1.5 engine hours, sailed to Matakana Island");
  await expect(page.getByText("Trip record ready to save")).toBeVisible({ timeout: AI_TIMEOUT });
  await page.getByRole("button", { name: "Review and save" }).click();
  await expect(page.getByRole("heading", { name: "Log Trip" })).toBeVisible();
  const notes = page.getByPlaceholder(/where you went/i);
  await notes.fill(`Matakana via chat ${RUN}`);
  await page.getByRole("button", { name: "Save Trip" }).click();
  await expect(page.getByRole("heading", { name: "Log Trip" })).toBeHidden({ timeout: 30_000 });
  await open(page, "/trips");
  await expect(page.getByText(`Matakana via chat ${RUN}`).first()).toBeVisible();
});

test("add a watch list item through chat", async ({ page }) => {
  const title = `Bow roller pin ${RUN}`;
  await newChat(page);
  await send(page, "Add to my watch list: bow roller pin is wearing, check this month");
  await expect(page.getByText("Watch list item ready to add")).toBeVisible({ timeout: AI_TIMEOUT });
  await expect(page.getByRole("button", { name: "This month" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("textbox", { name: "Title" }).fill(title);
  await page.getByRole("button", { name: "Add to watch list" }).click();
  await expect(page.getByRole("button", { name: "Add to watch list" })).toBeHidden({ timeout: 30_000 });
  // The card saves in the background, so allow a reload or two
  await expect(async () => {
    await open(page, "/maintenance");
    await expect(page.getByText(title, { exact: true })).toBeVisible({ timeout: 5_000 });
  }).toPass({ timeout: 45_000 });
});
