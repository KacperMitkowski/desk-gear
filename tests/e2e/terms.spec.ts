import { expect, test } from "@playwright/test"

const TERMS_HEADING = "Regulamin sklepu DeskGear"

test("/terms pokazuje regulamin zamiast 404", async ({ page }) => {
  const response = await page.goto("/terms")

  expect(response?.status()).toBe(200)
  await expect(page.getByRole("heading", { level: 1, name: TERMS_HEADING })).toBeVisible()
})

test("link w formularzu rejestracji otwiera regulamin", async ({ page }) => {
  await page.goto("/register")

  await page.getByRole("link", { name: "Regulamin DeskGear" }).click()

  await expect(page).toHaveURL(/\/terms$/)
  await expect(page.getByRole("heading", { level: 1, name: TERMS_HEADING })).toBeVisible()
})

for (const path of ["/login", "/register"]) {
  test(`link w stopce ${path} otwiera regulamin`, async ({ page }) => {
    await page.goto(path)

    await page.getByRole("link", { name: "Regulaminu DeskGear" }).click()

    await expect(page).toHaveURL(/\/terms$/)
    await expect(page.getByRole("heading", { level: 1, name: TERMS_HEADING })).toBeVisible()
  })
}
