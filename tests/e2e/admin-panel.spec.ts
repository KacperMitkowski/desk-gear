import { expect, test } from "@playwright/test"

// Dane admina z seeda (prisma/seed.ts). Prereq: `npm run db:seed`.
const ADMIN_EMAIL = process.env.ADMIN_SEED_EMAIL ?? "admin@desk-gear.local"
const ADMIN_PASSWORD = process.env.ADMIN_SEED_PASSWORD ?? "ChangeMe1234!"

test("gość otwierający /admin loguje się i ląduje na panelu", async ({ page }) => {
  await page.goto("/admin")

  // Gość trafia na /login z względnym callbackUrl wskazującym na /admin.
  await expect(page).toHaveURL(/\/login\?callbackUrl=/)

  await page.getByLabel("Adres email").fill(ADMIN_EMAIL)
  await page.getByLabel("Hasło", { exact: true }).fill(ADMIN_PASSWORD)
  await page.getByRole("button", { name: "Zaloguj się" }).click()

  // Po zalogowaniu wraca na /admin, nie na stronę główną.
  await expect(page).toHaveURL(/\/admin$/)
  await expect(page.getByRole("heading", { name: "Panel administracyjny" })).toBeVisible()
  await expect(page.getByRole("heading", { name: "Niski stan magazynowy" })).toBeVisible()
})
