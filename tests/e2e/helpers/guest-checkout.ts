import { expect, type Page } from "@playwright/test"

// Wspólne kroki kasy gościa dla specyfikacji e2e (D5). Prereq: `npm run db:seed`.

export type GuestInvoice = {
  company: string
  nip: string
  separateAddress?: { street: string; postalCode: string; city: string }
}

export type GuestCheckoutOptions = {
  email?: string
  // Sprawdza, że pusty e-mail blokuje „Dalej” i pokazuje komunikat pola (D11), zanim e-mail zostanie wpisany.
  requireEmailFirst?: boolean
  invoice?: GuestInvoice
  // Wywoływane na kroku „Podsumowanie”, tuż przed „Zamawiam i płacę”.
  beforeSubmit?: (page: Page, productName: string) => Promise<void>
}

// Otwiera po kolei karty z /products, aż trafi na PDP z aktywnym „Dodaj do koszyka” i polem ilości o max >= 2.
export async function openAddableProduct(page: Page): Promise<string> {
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

// Płaci na hostowanej stronie Stripe Checkout (tryb testowy) kartą 4242 4242 4242 4242 (D12).
// Pola wskazujemy po id strony Stripe, bo jej etykiety zależą od języka przeglądarki.
async function payOnStripe(page: Page): Promise<void> {
  await page.waitForURL(/^https:\/\/checkout\.stripe\.com\//, { timeout: 60_000 })
  await page.locator("#cardNumber").fill("4242424242424242")
  await page.locator("#cardExpiry").fill("1230")
  await page.locator("#cardCvc").fill("123")
  const cardholder = page.locator("#billingName")
  if (await cardholder.isVisible()) await cardholder.fill("Jan Kowalski")
  await page.locator(".SubmitButton").click()
}

// Składa zamówienie gościa od karty produktu, przez płatność na stronie Stripe, do podziękowania
// i zwraca numer zamówienia z adresu /checkout/<numer zamówienia>/thank-you.
export async function placeGuestOrder(
  page: Page,
  options: GuestCheckoutOptions = {},
): Promise<string> {
  const {
    email = "gosc.e2e@example.com",
    requireEmailFirst = false,
    invoice,
    beforeSubmit,
  } = options
  const name = await openAddableProduct(page)

  await page.getByRole("button", { name: "Dodaj do koszyka" }).click()
  await expect(page.getByText("Dodano do koszyka")).toBeVisible()

  await page.goto("/cart")
  await expect(page.getByRole("link", { name, exact: true })).toBeVisible()
  await page.getByRole("link", { name: "Do kasy" }).click()
  await expect(page).toHaveURL("/checkout")

  // Kontakt.
  await expect(page.getByRole("heading", { level: 2, name: "Kontakt", exact: true })).toBeVisible()
  if (requireEmailFirst) {
    await page.getByRole("button", { name: "Dalej" }).click()
    await expect(page.locator("#email-error")).toBeVisible()
    await expect(
      page.getByRole("heading", { level: 2, name: "Kontakt", exact: true }),
    ).toBeVisible()
  }
  await page.getByLabel("E-mail", { exact: true }).fill(email)
  await page.getByRole("button", { name: "Dalej" }).click()

  // Adres.
  await expect(page.getByRole("heading", { level: 2, name: "Adres", exact: true })).toBeVisible()
  await page.getByLabel("Imię i nazwisko", { exact: true }).fill("Jan Kowalski")
  await page.getByLabel("Ulica i numer domu", { exact: true }).fill("ul. Testowa 1")
  await page.getByLabel("Kod pocztowy", { exact: true }).fill("00-950")
  await page.getByLabel("Miasto", { exact: true }).fill("Warszawa")

  if (invoice) {
    await page.getByLabel("Chcę fakturę na firmę", { exact: true }).check()
    await page.getByLabel("Nazwa firmy", { exact: true }).fill(invoice.company)
    await page.getByLabel("NIP", { exact: true }).fill(invoice.nip)
    if (invoice.separateAddress) {
      await page
        .getByLabel("Adres do faktury taki sam jak adres dostawy", { exact: true })
        .uncheck()
      const invoiceAddress = page.getByRole("group", { name: "Adres do faktury", exact: true })
      await invoiceAddress
        .getByLabel("Ulica i numer domu", { exact: true })
        .fill(invoice.separateAddress.street)
      await invoiceAddress
        .getByLabel("Kod pocztowy", { exact: true })
        .fill(invoice.separateAddress.postalCode)
      await invoiceAddress.getByLabel("Miasto", { exact: true }).fill(invoice.separateAddress.city)
    }
  }
  await page.getByRole("button", { name: "Dalej" }).click()

  // Podsumowanie.
  await expect(
    page.getByRole("heading", { level: 2, name: "Podsumowanie", exact: true }),
  ).toBeVisible()
  await beforeSubmit?.(page, name)

  await page.getByRole("button", { name: "Zamawiam i płacę" }).click()

  await payOnStripe(page)

  // Podziękowanie (powrót ze Stripe): numer zamówienia z adresu.
  await expect(page).toHaveURL(/\/checkout\/DG-[^/]+\/thank-you$/, { timeout: 60_000 })
  const match = new URL(page.url()).pathname.match(/^\/checkout\/([^/]+)\/thank-you$/)
  const orderNumber = match?.[1]
  if (!orderNumber) throw new Error(`Nieoczekiwany adres podziękowania: ${page.url()}`)
  return decodeURIComponent(orderNumber)
}
