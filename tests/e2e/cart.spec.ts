import { expect, test, type Page } from "@playwright/test"

// Prereq: `npm run db:seed`. Seed bez zmian (D13): produkt do testu szukamy na liście /products.
// Gość przechodzi PDP -> „Dodaj do koszyka” -> /cart: zmiana ilości i usunięcie pozycji (R31)
// oraz wejście do kasy: /cart -> „Do kasy” -> /checkout na kroku Kontakt.

// Otwiera po kolei karty z /products, aż trafi na PDP z aktywnym „Dodaj do koszyka” i polem ilości o max >= 2.
async function openAddableProduct(page: Page): Promise<string> {
  await page.goto("/products")
  // Lista renderuje się strumieniowo: bez czekania na kartę evaluateAll potrafi zebrać zero linków.
  const productLinks = page.getByRole("main").locator('a[href^="/products/"]')
  await expect(productLinks.first()).toBeVisible()
  const hrefs = await productLinks.evaluateAll((links) =>
    links.map((link) => link.getAttribute("href") ?? ""),
  )

  for (const href of new Set(hrefs)) {
    await page.goto(href)
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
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

test("gość: PLP -> PDP -> dodaj do koszyka -> /cart -> „Do kasy” -> krok Kontakt", async ({
  page,
}) => {
  const name = await openAddableProduct(page)

  await page.getByRole("button", { name: "Dodaj do koszyka" }).click()
  await expect(page.getByText("Dodano do koszyka")).toBeVisible()

  await page.goto("/cart")
  await expect(page.getByRole("link", { name, exact: true })).toBeVisible()

  await page.getByRole("link", { name: "Do kasy" }).click()
  await expect(page).toHaveURL("/checkout")
  await expect(page.getByRole("heading", { level: 2, name: "Kontakt", exact: true })).toBeVisible()
})
