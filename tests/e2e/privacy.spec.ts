import { expect, test } from "@playwright/test"

const PRIVACY_HEADING = "Polityka prywatności DeskGear"

test("/privacy pokazuje politykę prywatności zamiast 404", async ({ page }) => {
  const response = await page.goto("/privacy")

  expect(response?.status()).toBe(200)
  await expect(page.getByRole("heading", { level: 1, name: PRIVACY_HEADING })).toBeVisible()
})

for (const path of ["/login", "/register"]) {
  test(`link w stopce ${path} otwiera politykę prywatności`, async ({ page }) => {
    await page.goto(path)

    await page.getByRole("link", { name: "Polityką ochrony prywatności" }).click()

    await expect(page).toHaveURL(/\/privacy$/)
    await expect(page.getByRole("heading", { level: 1, name: PRIVACY_HEADING })).toBeVisible()
  })
}
