import { expect, test } from "@playwright/test"

// Prereq: `npm run db:seed`.
test("kliknięcie produktu na liście otwiera jego stronę z nazwą jako h1, bez szkieletu listy", async ({
  page,
}) => {
  await page.goto("/products")
  const card = page.locator('a[href^="/products/"]').first()
  const name = (await card.getByRole("heading", { level: 3 }).innerText()).trim()
  const href = await card.getAttribute("href")

  await card.click()

  await expect(page).toHaveURL(new RegExp(`${href}$`))
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible()
  await expect(page.getByText(/Znaleziono produktów/)).toHaveCount(0)
})

test("nieistniejący slug daje stronę 404", async ({ page }) => {
  const response = await page.goto("/products/nonexistent-slug-zzz")

  expect(response?.status()).toBe(404)
})
