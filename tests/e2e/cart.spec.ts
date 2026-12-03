import { expect, test, type Page } from "@playwright/test"

// Prereq: `npm run db:seed`. Seed bez zmian (D13): produkt do testu szukamy na liście /products.
// Gość przechodzi PDP -> „Dodaj do koszyka” -> /cart: zmiana ilości i usunięcie pozycji (R31)
// oraz pełen flow do placeholdera checkoutu: /cart -> „Do kasy” -> /checkout -> powrót do koszyka.

// Otwiera po kolei karty z /products, aż trafi na PDP z aktywnym „Dodaj do koszyka” i polem ilości o max >= 2.
async function openAddableProduct(page: Page): Promise<string> {
  await page.goto("/products")
  const hrefs = await page
    .locator('a[href^="/products/"]')
    .evaluateAll((links) => links.map((link) => link.getAttribute("href") ?? ""))

  for (const href of new Set(hrefs)) {
    await page.goto(href)
    const addButton = page.getByRole("button", { name: "Dodaj do koszyka" })
    const quantity = page.getByLabel("Ilość", { exact: true })
    if ((await addButton.count()) === 0 || (await quantity.count()) === 0) continue
    if (!(await addButton.isEnabled())) continue
    const max = Number(await quantity.getAttribute("max"))
    if (max >= 2) {
      return (await page.getByRole("heading", { level: 1 }).innerText()).trim()
    }
  }
  throw new Error("Seed nie zawiera produktu z aktywnym „Dodaj do koszyka” i stanem >= 2")
}

test("gość: PDP -> dodaj do koszyka -> /cart: zmiana ilości i usunięcie pozycji", async ({
  page,
}) => {
  const name = await openAddableProduct(page)

  await page.getByRole("button", { name: "Dodaj do koszyka" }).click()
  await expect(page.getByText("Dodano do koszyka")).toBeVisible()

  await page.goto("/cart")
  const quantity = page.getByRole("spinbutton", { name: `Ilość: ${name}` })
  await expect(page.getByRole("link", { name, exact: true })).toBeVisible()
  await expect(quantity).toHaveValue("1")

  await page.getByRole("button", { name: `Zwiększ ilość: ${name}` }).click()
  await expect(quantity).toHaveValue("2")

  await page.getByRole("button", { name: `Zmniejsz ilość: ${name}` }).click()
  await expect(quantity).toHaveValue("1")

  await page.getByRole("button", { name: `Usuń z koszyka: ${name}` }).click()
  await expect(page.getByText("Usunięto z koszyka")).toBeVisible()
  await expect(page.getByText("Twój koszyk jest pusty")).toBeVisible()
})

test("gość: PLP -> PDP -> dodaj do koszyka -> /cart -> „Do kasy” -> placeholder checkoutu", async ({
  page,
}) => {
  const name = await openAddableProduct(page)

  await page.getByRole("button", { name: "Dodaj do koszyka" }).click()
  await expect(page.getByText("Dodano do koszyka")).toBeVisible()

  await page.goto("/cart")
  await expect(page.getByRole("link", { name, exact: true })).toBeVisible()

  await page.getByRole("link", { name: "Do kasy" }).click()
  await expect(page).toHaveURL("/checkout")
  await expect(page.getByText("Składanie zamówień będzie dostępne wkrótce.")).toBeVisible()

  await page.getByRole("link", { name: "Wróć do koszyka" }).click()
  await expect(page).toHaveURL("/cart")
})
