# NautIQ end-to-end tests

Playwright tests that drive the real app in a phone-sized browser (Pixel 7), the
way a boat owner would. They run only when asked; there is no CI schedule.

## What a run does

1. **public**: signed-out pages: login, redirects, wrong password, sign-up and
   forgot-password (the Supabase calls are faked, so no account or email is created).
2. **setup**: signs in as a brand-new account and goes through onboarding,
   creating the boat "E2E Test Boat".
3. **app**: every feature on that boat, in order:
   - `01-pages`: every page loads without errors, the nav, the header logo, the home tiles, help.
   - `02-trips`: log a trip with crew and POB, crew name offered next time, edit, engine hours on Health, delete.
   - `03-components`: add with intervals, log maintenance with cost and a part, stock comes off inventory, status filters, edit (auto-save), delete.
   - `04-watch-list`: add, sorted by target period, edit, resolve by logging maintenance, delete.
   - `05-inventory`: add, Use/Add/Set stock, LOW/STOCKED tiles, search, edit (auto-save), delete, import page.
   - `06-chat`: a question, a quick prompt, log a trip through chat, add a watch item through chat (real AI calls).
   - `07-settings`: dark mode, greeting card, notification preferences, edit boat, co-owner invite link create/open/revoke.
   - `08-security`: another owner's boat can't be read or changed, anonymous callers can't use functions, list files or read tables.
4. **cleanup**: deletes the test account through Settings > Delete my account,
   which removes its boat, trips, inventory and photos.

A test marked `test.fail` is a known app bug: it passes while the bug is there and
turns red once the bug is fixed, as a reminder to remove the marker.

## Running

1. Make a throwaway account: edit the email and password in
   `e2e/scripts/create-test-user.sql` (keep the `@nautiq-e2e.test` domain) and run it
   in the Supabase SQL editor. It is confirmed straight away and gets no emails.
2. Set the environment (never commit these):

   | Variable | What |
   |---|---|
   | `E2E_EMAIL`, `E2E_PASSWORD` | the account from step 1 |
   | `PLAYWRIGHT_BASE_URL` | defaults to `https://preview.nautiq.cloud`; use `https://app.nautiq.cloud` for production |
   | `VERCEL_AUTOMATION_BYPASS_SECRET` | needed for preview.nautiq.cloud (Vercel > Settings > Deployment Protection > Protection Bypass for Automation) |
   | `SUPABASE_ANON_KEY` | the project's publishable key; without it the security checks are skipped |
   | `E2E_OTHER_BOAT_ID` | any boat owned by someone else, for the cross-account checks |

3. Run everything: `npm run test:e2e`

Re-running only the feature tests against the same account (after a full run
was stopped before cleanup): `npm run test:e2e -- --project=app --no-deps`.
One file: add its path, e.g. `e2e/app/05-inventory.spec.ts`.

The account must be brand new for a full run, because the setup step goes through
onboarding. Each full run deletes its account at the end, so make a new one next time.
