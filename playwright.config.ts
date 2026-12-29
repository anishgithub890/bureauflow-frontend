import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { defineConfig, devices } from "@playwright/test";

if (existsSync(".env")) loadEnvFile(".env");

/** Runs against the local backend and Keycloak ("make dev" there) and a production build of this app. */
export default defineConfig({
  // Without a limit, a repeated step would hide a failure until the whole test ends.
  expect: { toPass: { timeout: 20_000 } },
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: "list",
  timeout: 15_000,
  // Uses the installed Chrome, so no extra browser has to be downloaded.
  use: { baseURL: "http://localhost:3000", channel: "chrome", trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: devices["Desktop Chrome"] },
    { name: "phone", use: devices["Pixel 7"], grep: /@phone/ },
  ],
  webServer: {
    command: "pnpm build && pnpm start",
    url: "http://localhost:3000/login",
    reuseExistingServer: !process.env.CI,
    timeout: 90_000,
  },
});
