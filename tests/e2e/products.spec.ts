import { expect, test } from "@playwright/test"

// Prereq: `npm run db:seed`.
test("wybór kilku kategorii zmienia URL i listę, reset czyści filtry", async ({ page }) => {
  await page.goto("/products")
  const results = page.getByText(/Znaleziono produktów: \d+/)
  const total = async () => Number((await results.innerText()).match(/\d+/)?.[0])
  const all = await total()

  await page.getByRole("button", { name: /^Kategoria/ }).click()
  await page.getByRole("menuitemcheckbox", { name: "Klawiatury" }).click()
  await expect(page).toHaveURL(/\/products\?category=keyboards$/)
  await expect.poll(total).toBeLessThan(all)
  const keyboards = await total()

  // Lista pozostaje otwarta po odświeżeniu wyników.
  await page.getByRole("menuitemcheckbox", { name: "Myszki" }).click()
  await expect(page).toHaveURL(/\/products\?category=keyboards&category=mice$/)
  await expect.poll(total).toBeGreaterThan(keyboards)

  await page.keyboard.press("Escape")
  await page.getByRole("button", { name: "Wyczyść filtry" }).click()
  await expect(page).toHaveURL(/\/products$/)
  await expect.poll(total).toBe(all)
})

test("strona poza zakresem przekierowuje na ostatnią z zachowaniem filtrów", async ({ page }) => {
  await page.goto("/products?sort=price-asc&page=9999")

  await expect(page).toHaveURL(/\/products\?sort=price-asc&page=\d{1,3}$/)
  await expect(page.getByRole("button", { name: "Następna" })).toBeDisabled()
  await expect(page.getByRole("link", { name: "Poprzednia" })).toBeVisible()
})
