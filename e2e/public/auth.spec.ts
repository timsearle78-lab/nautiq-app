import { test, expect } from "@playwright/test";

// Signed-out pages. Nothing here creates an account or sends an email:
// calls that would are intercepted with page.route.

test("login page loads", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Forgot password?" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Create an account" })).toBeVisible();
});

test("signed-out visitors are sent to login and back afterwards", async ({ page }) => {
  for (const path of ["/trips", "/maintenance", "/inventory", "/settings", "/chat"]) {
    await page.goto(path);
    await expect(page).toHaveURL(new RegExp(`/login\\?next=${encodeURIComponent(path)}`));
  }
});

test("wrong password is rejected", async ({ page }) => {
  await page.goto("/login");
  await page.locator("#email").fill("nobody@nautiq-e2e.test");
  await page.locator("#password").fill("not-the-password-123");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText(/invalid login credentials|invalid/i).first()).toBeVisible({ timeout: 20_000 });
  await expect(page).toHaveURL(/\/login/);
});

test("sign-up checks the password before creating anything", async ({ page }) => {
  let signupCalls = 0;
  await page.route("**/auth/v1/signup**", (route) => {
    signupCalls++;
    return route.abort();
  });
  await page.goto("/signup");
  await expect(page.getByRole("heading", { name: "Create account" })).toBeVisible();
  await page.getByRole("textbox", { name: "Your name" }).fill("E2E Tester");
  await page.getByRole("textbox", { name: "Email" }).fill("e2e-signup@nautiq-e2e.test");

  await page.getByRole("textbox", { name: "Password", exact: true }).fill("short");
  await page.getByRole("textbox", { name: "Confirm password" }).fill("short");
  await page.getByRole("button", { name: "Create account" }).click();
  // The browser's own check stops a short password before the app sees it
  const tooShort = await page.getByRole("textbox", { name: "Password", exact: true })
    .evaluate((el) => (el as HTMLInputElement).validity.tooShort);
  expect(tooShort).toBe(true);
  await expect(page).toHaveURL(/\/signup/);

  await page.getByRole("textbox", { name: "Password", exact: true }).fill("long-enough-1");
  await page.getByRole("textbox", { name: "Confirm password" }).fill("long-enough-2");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Passwords do not match.")).toBeVisible();
  expect(signupCalls).toBe(0);
});

test("sign-up goes to email verification (Supabase call faked)", async ({ page }) => {
  await page.route("**/auth/v1/signup**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ id: "00000000-0000-0000-0000-000000000000", email: "e2e-signup@nautiq-e2e.test", identities: [{}] }),
    }),
  );
  await page.route("**/api/webhooks/new-user", (route) => route.fulfill({ status: 200, body: "{}" }));
  await page.goto("/signup");
  await page.getByRole("textbox", { name: "Your name" }).fill("E2E Tester");
  await page.getByRole("textbox", { name: "Email" }).fill("e2e-signup@nautiq-e2e.test");
  await page.getByRole("textbox", { name: "Password", exact: true }).fill("long-enough-1");
  await page.getByRole("textbox", { name: "Confirm password" }).fill("long-enough-1");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/verify-email\?email=/, { timeout: 20_000 });
});

test("forgot password sends a code (Supabase call faked)", async ({ page }) => {
  await page.route("**/auth/v1/otp**", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: "{}" }),
  );
  await page.goto("/forgot-password");
  await expect(page.getByRole("heading", { name: "Reset password" })).toBeVisible();
  await page.getByRole("textbox", { name: "Email" }).fill("e2e-reset@nautiq-e2e.test");
  await page.getByRole("button", { name: "Send code" }).click();
  await expect(page).toHaveURL(/\/update-password\?email=/, { timeout: 20_000 });
});

test("legal pages load", async ({ page }) => {
  for (const path of ["/legal/terms", "/legal/privacy"]) {
    const res = await page.goto(path);
    expect(res?.status(), path).toBeLessThan(400);
    await expect(page.getByRole("heading").first()).toBeVisible();
  }
});
