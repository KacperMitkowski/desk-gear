import { expect, test, type Page } from "@playwright/test"

// Prereq: `npm run db:seed`. Gate Fazy 2 (R22): gość przechodzi z koszyka przez trzy kroki kasy
// (Kontakt, Adres, Podsumowanie) do podziękowania. Produkt szukamy na /products, bo stan seeda jest losowy (jak w cart.spec.ts).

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

test("guest checkout", async ({ page }) => {
  const name = await openAddableProduct(page)

  await page.getByRole("button", { name: "Dodaj do koszyka" }).click()
  await expect(page.getByText("Dodano do koszyka")).toBeVisible()

  await page.goto("/cart")
  await expect(page.getByRole("link", { name, exact: true })).toBeVisible()
  await page.getByRole("link", { name: "Do kasy" }).click()
  await expect(page).toHaveURL("/checkout")

  // Kontakt: pusty e-mail blokuje „Dalej” i pokazuje komunikat pola (D11).
  await expect(page.getByRole("heading", { level: 2, name: "Kontakt", exact: true })).toBeVisible()
  await page.getByRole("button", { name: "Dalej" }).click()
  await expect(page.locator("#email-error")).toBeVisible()
  await expect(page.getByRole("heading", { level: 2, name: "Kontakt", exact: true })).toBeVisible()

  await page.getByLabel("E-mail", { exact: true }).fill("gosc.e2e@example.com")
  await page.getByRole("button", { name: "Dalej" }).click()

  // Adres.
  await expect(page.getByRole("heading", { level: 2, name: "Adres", exact: true })).toBeVisible()
  await page.getByLabel("Imię i nazwisko", { exact: true }).fill("Jan Kowalski")
  await page.getByLabel("Ulica i numer domu", { exact: true }).fill("ul. Testowa 1")
  await page.getByLabel("Kod pocztowy", { exact: true }).fill("00-950")
  await page.getByLabel("Miasto", { exact: true }).fill("Warszawa")
  await page.getByRole("button", { name: "Dalej" }).click()

  // Podsumowanie: produkt, kurier 0,00 zł i wpisane dane.
  await expect(
    page.getByRole("heading", { level: 2, name: "Podsumowanie", exact: true }),
  ).toBeVisible()
  await expect(page.getByText(name, { exact: true })).toBeVisible()
  await expect(page.getByText(/^Kurier: 0,00\s+zł$/)).toBeVisible()

  await page.getByRole("button", { name: "Zamawiam i płacę" }).click()

  // Podziękowanie: nagłówek i status „Opłacone”.
  await expect(page).toHaveURL(/\/checkout\/DG-[^/]+\/thank-you$/)
  await expect(
    page.getByRole("heading", { level: 1, name: "Dziękujemy za zamówienie", exact: true }),
  ).toBeVisible()
  await expect(page.getByText("Opłacone", { exact: true })).toBeVisible()

  // Po złożeniu zamówienia koszyk jest pusty: licznik w nagłówku bez liczby pozycji.
  await expect(
    page.getByRole("link", { name: "Koszyk, liczba produktów: 0", exact: true }),
  ).toBeVisible()
})

test("guest checkout with invoice and a separate invoice address", async ({ page }) => {
  const name = await openAddableProduct(page)

  await page.getByRole("button", { name: "Dodaj do koszyka" }).click()
  await expect(page.getByText("Dodano do koszyka")).toBeVisible()

  await page.goto("/cart")
  await expect(page.getByRole("link", { name, exact: true })).toBeVisible()
  await page.getByRole("link", { name: "Do kasy" }).click()
  await expect(page).toHaveURL("/checkout")

  // Kontakt.
  await expect(page.getByRole("heading", { level: 2, name: "Kontakt", exact: true })).toBeVisible()
  await page.getByLabel("E-mail", { exact: true }).fill("gosc.faktura.e2e@example.com")
  await page.getByRole("button", { name: "Dalej" }).click()

  // Adres dostawy i faktura na firmę z osobnym adresem do faktury.
  await expect(page.getByRole("heading", { level: 2, name: "Adres", exact: true })).toBeVisible()
  await page.getByLabel("Imię i nazwisko", { exact: true }).fill("Jan Kowalski")
  await page.getByLabel("Ulica i numer domu", { exact: true }).fill("ul. Testowa 1")
  await page.getByLabel("Kod pocztowy", { exact: true }).fill("00-950")
  await page.getByLabel("Miasto", { exact: true }).fill("Warszawa")

  await page.getByLabel("Chcę fakturę na firmę", { exact: true }).check()
  await page.getByLabel("Nazwa firmy", { exact: true }).fill("Firma Testowa Sp. z o.o.")
  await page.getByLabel("NIP", { exact: true }).fill("123-456-32-18")
  await page.getByLabel("Adres do faktury taki sam jak adres dostawy", { exact: true }).uncheck()

  const invoiceAddress = page.getByRole("group", { name: "Adres do faktury", exact: true })
  await invoiceAddress.getByLabel("Ulica i numer domu", { exact: true }).fill("ul. Fakturowa 5")
  await invoiceAddress.getByLabel("Kod pocztowy", { exact: true }).fill("00-001")
  await invoiceAddress.getByLabel("Miasto", { exact: true }).fill("Kraków")
  await page.getByRole("button", { name: "Dalej" }).click()

  // Podsumowanie: firma, znormalizowany NIP i adres do faktury różny od adresu dostawy.
  await expect(
    page.getByRole("heading", { level: 2, name: "Podsumowanie", exact: true }),
  ).toBeVisible()
  await expect(page.getByRole("heading", { level: 3, name: "Faktura", exact: true })).toBeVisible()
  await expect(page.getByText("Firma Testowa Sp. z o.o.", { exact: true })).toBeVisible()
  await expect(page.getByText("NIP: 1234563218", { exact: true })).toBeVisible()
  await expect(page.getByText("ul. Fakturowa 5", { exact: true })).toBeVisible()
  await expect(page.getByText("00-001 Kraków", { exact: true })).toBeVisible()

  await page.getByRole("button", { name: "Zamawiam i płacę" }).click()

  // Podziękowanie: wpis „Faktura” z zapisanego zamówienia.
  await expect(page).toHaveURL(/\/checkout\/DG-[^/]+\/thank-you$/)
  await expect(
    page.getByRole("heading", { level: 1, name: "Dziękujemy za zamówienie", exact: true }),
  ).toBeVisible()
  await expect(page.getByText("Opłacone", { exact: true })).toBeVisible()
  await expect(page.getByText("Faktura", { exact: true })).toBeVisible()
  await expect(page.getByText("Firma Testowa Sp. z o.o.", { exact: true })).toBeVisible()
  await expect(page.getByText("NIP: 1234563218", { exact: true })).toBeVisible()
  await expect(page.getByText("ul. Fakturowa 5", { exact: true })).toBeVisible()
  await expect(page.getByText("00-001 Kraków", { exact: true })).toBeVisible()
})
