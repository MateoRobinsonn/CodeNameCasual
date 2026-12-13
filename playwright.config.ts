import { defineConfig, devices } from "@playwright/test";

// Smoke tests run against a production build (`next build && next start`),
// the same thing the host serves, on a port that doesn't clash with `next dev`.
// In CI there are no Supabase secrets, so the catalog is empty and the tests
// check that every page still renders. Locally, .env.local is picked up and
// the same tests also run against your real catalog.
const PORT = Number(process.env.E2E_PORT ?? 3100);
const baseURL = process.env.E2E_BASE_URL ?? `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    // Primary target: Android Chrome.
    { name: "android", use: { ...devices["Pixel 7"] } },
    { name: "laptop", use: { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 768 } } },
  ],
  // Set E2E_BASE_URL to test an already running server (e.g. a Vercel preview).
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: `npm run build && npm run start -- --port ${PORT}`,
        url: baseURL,
        timeout: 240_000,
        reuseExistingServer: !process.env.CI,
      },
});
