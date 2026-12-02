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

test("nieistniejący slug daje status 404 i stronę produktu z linkiem do listy", async ({
  page,
}) => {
  const response = await page.goto("/products/nonexistent-slug-zzz")

  expect(response?.status()).toBe(404)
  await expect(page.getByRole("heading", { level: 1, name: "Produkt nie istnieje" })).toBeVisible()
  await expect(page.getByRole("link", { name: "Wróć do listy produktów" })).toHaveAttribute(
    "href",
    "/products",
  )
})

test("tytuł karty otwartego produktu to „{nazwa} | DeskGear” z jednym „DeskGear”", async ({
  page,
}) => {
  await page.goto("/products")
  const card = page.locator('a[href^="/products/"]').first()
  const name = (await card.getByRole("heading", { level: 3 }).innerText()).trim()

  await card.click()

  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible()
  await expect(page).toHaveTitle(`${name} | DeskGear`)
  expect((await page.title()).match(/DeskGear/g)).toHaveLength(1)
})
