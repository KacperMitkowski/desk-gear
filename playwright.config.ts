import { loadEnvConfig } from "@next/env"
import { defineConfig, devices } from "@playwright/test"

// Te same pliki .env co seed (prisma/seed.ts), zanim załaduje się jakikolwiek spec: dane admina z seeda
// (ADMIN_SEED_EMAIL/PASSWORD) muszą być widoczne w testach. Wartości wyeksportowane w shellu mają pierwszeństwo.
loadEnvConfig(process.cwd())

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: "html",
  use: {
    baseURL: "http://localhost:3000",
    trace: "on-first-retry",
    // Wszystkie testy e2e zakładają sklep po polsku; wykrywanie z Accept-Language sprawdza osobny spec (R14).
    storageState: {
      cookies: [
        {
          name: "__dg_locale",
          value: "pl",
          domain: "localhost",
          path: "/",
          expires: -1,
          httpOnly: false,
          secure: false,
          sameSite: "Lax",
        },
      ],
      origins: [],
    },
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: process.env.CI ? "npm run start" : "npm run dev",
    url: "http://localhost:3000",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
})
