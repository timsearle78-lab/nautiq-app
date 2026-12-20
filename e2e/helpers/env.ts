export const E2E_EMAIL = process.env.E2E_EMAIL ?? "";
export const E2E_PASSWORD = process.env.E2E_PASSWORD ?? "";

export function requireCredentials() {
  if (!E2E_EMAIL || !E2E_PASSWORD) {
    throw new Error("Set E2E_EMAIL and E2E_PASSWORD for a brand-new throwaway test account (see e2e/README.md)");
  }
}

/** Boat created during onboarding; every app test works on this boat. */
export const TEST_BOAT = "E2E Test Boat";

/** Short unique suffix so names from different runs never clash. */
export const RUN = Date.now().toString(36).slice(-5);
