import { test, expect, type Page } from "@playwright/test";
import { open } from "../helpers/app";

// Checks that the database and API refuse access to other people's data.
// Every call here is read-only or harmless if it were (wrongly) allowed:
// updates set a column to its own value, deletes name a boat that doesn't exist.

const SUPABASE_URL = process.env.SUPABASE_URL ?? "https://xtdbogpkgkcrtoeazcuv.supabase.co";
const ANON_KEY = process.env.SUPABASE_ANON_KEY ?? "";
/** A boat that belongs to someone else (see e2e/README.md). */
const OTHER_BOAT = process.env.E2E_OTHER_BOAT_ID ?? "";
const NO_SUCH_BOAT = "00000000-0000-4000-8000-000000000000";
const BUCKETS = ["boat-images", "maintenance-photos", "inventory-photos", "watch-item-photos", "trip-photos", "inventory-imports"];

test.skip(!ANON_KEY, "Set SUPABASE_ANON_KEY (the project's publishable key) to run the security checks");

type Res = { status: number; body: unknown };

/** The signed-in user's access token, read from the Supabase auth cookie. */
async function accessToken(page: Page) {
  const cookies = await page.context().cookies();
  const parts = cookies
    .filter((c) => /^sb-.*-auth-token(\.\d+)?$/.test(c.name))
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((c) => c.value)
    .join("");
  const json = parts.startsWith("base64-") ? Buffer.from(parts.slice(7), "base64").toString() : decodeURIComponent(parts);
  return JSON.parse(json).access_token as string;
}

/** Call Supabase from inside the page (requests go out like the app's own). */
async function supa(page: Page, path: string, init: { method?: string; body?: unknown; token?: string | null; prefer?: string } = {}): Promise<Res> {
  return page.evaluate(
    async ({ url, key, path, init }) => {
      const headers: Record<string, string> = { apikey: key, "Content-Type": "application/json" };
      if (init.token) headers.Authorization = `Bearer ${init.token}`;
      if (init.prefer) headers.Prefer = init.prefer;
      const r = await fetch(url + path, {
        method: init.method ?? "GET",
        headers,
        body: init.body === undefined ? undefined : JSON.stringify(init.body),
      });
      const text = await r.text();
      let body: unknown = text;
      try { body = JSON.parse(text); } catch {}
      return { status: r.status, body };
    },
    { url: SUPABASE_URL, key: ANON_KEY, path, init },
  );
}

test.describe("signed-in user cannot reach another owner's boat", () => {
  test.skip(!OTHER_BOAT, "Set E2E_OTHER_BOAT_ID to a boat owned by someone else");

  test("cannot read the boat or its records", async ({ page }) => {
    await open(page, "/chat");
    const token = await accessToken(page);
    for (const table of ["boats?id", "trips?boat_id", "components?boat_id", "inventory_items?boat_id", "maintenance_watch_items?boat_id", "maintenance_events?boat_id"]) {
      const res = await supa(page, `/rest/v1/${table}=eq.${OTHER_BOAT}&select=*`, { token });
      expect(res.status, table).toBe(200);
      expect(res.body, table).toEqual([]);
    }
  });

  test("cannot change the boat", async ({ page }) => {
    await open(page, "/chat");
    const token = await accessToken(page);
    // A no-op update: if it were allowed, it would change nothing
    const res = await supa(page, `/rest/v1/boats?id=eq.${OTHER_BOAT}`, {
      method: "PATCH", token, body: {}, prefer: "return=representation",
    });
    expect(Array.isArray(res.body) ? res.body : []).toEqual([]);
  });

  test("app API refuses the boat", async ({ page }) => {
    await open(page, "/chat");
    const crew = await page.evaluate(async (id) => {
      const r = await fetch(`/api/boats/crew-names?boatId=${id}`);
      return { status: r.status, body: await r.json().catch(() => null) };
    }, OTHER_BOAT);
    expect(crew.body?.names ?? []).toEqual([]);

    const members = await page.evaluate(async (id) => (await fetch(`/api/boats/${id}/members`)).status, OTHER_BOAT);
    expect(members).toBeGreaterThanOrEqual(400);
  });
});

test("database functions refuse anonymous callers", async ({ page }) => {
  await open(page, "/chat");
  const res = await supa(page, "/rest/v1/rpc/delete_boat_cascade", {
    method: "POST", body: { p_boat_id: NO_SUCH_BOAT, p_user_id: NO_SUCH_BOAT },
  });
  expect(res.status).toBeGreaterThanOrEqual(400);
});

test("anonymous visitors cannot list stored files", async ({ page }) => {
  await open(page, "/chat");
  for (const bucket of BUCKETS) {
    const res = await supa(page, `/storage/v1/object/list/${bucket}`, {
      method: "POST", body: { prefix: "", limit: 5 },
    });
    const listed = Array.isArray(res.body) ? res.body.length : 0;
    expect(listed, bucket).toBe(0);
  }
});

test("anonymous visitors cannot read app tables", async ({ page }) => {
  await open(page, "/chat");
  for (const table of ["boats", "trips", "inventory_items", "boat_invites", "subscriptions"]) {
    const res = await supa(page, `/rest/v1/${table}?select=*&limit=1`);
    const rows = Array.isArray(res.body) ? res.body.length : 0;
    expect(rows, table).toBe(0);
  }
});

test("signup webhook rejects the client's placeholder secret", async ({ page }) => {
  await open(page, "/chat");
  const status = await page.evaluate(async () =>
    (await fetch("/api/webhooks/new-user", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-webhook-secret": "internal" },
      body: JSON.stringify({ record: { email: "e2e-probe@nautiq-e2e.test" } }),
    })).status,
  );
  // 401 when WEBHOOK_SECRET is set; 500 when it isn't configured. Either way, refused.
  expect(status).toBeGreaterThanOrEqual(400);
});

test("signed-out API calls are refused", async ({ browser }) => {
  const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const page = await ctx.newPage();
  await page.goto("/login");
  for (const path of [`/api/boats/crew-names?boatId=${NO_SUCH_BOAT}`, `/api/boats/${NO_SUCH_BOAT}/members`]) {
    const status = await page.evaluate(async (p) => (await fetch(p)).status, path);
    expect(status, path).toBeGreaterThanOrEqual(400);
  }
  await ctx.close();
});
