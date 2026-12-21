import { expect, test, type Frame, type Page } from "@playwright/test"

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

// Ramka strony Stripe Checkout z formularzem płatności: Stripe renderuje go w iframe, nie w samej stronie.
// Szukamy po id pola numeru karty, nie po etykiecie, bo etykiety zależą od języka strony (R21, D5).
async function stripePaymentFrame(page: Page): Promise<Frame> {
  let found: Frame | undefined
  await expect
    .poll(
      async () => {
        for (const frame of page.frames()) {
          try {
            if ((await frame.locator("#payment-numberInput").count()) > 0) {
              found = frame
              return true
            }
          } catch {
            // Ramka znika w trakcie ładowania strony Stripe: szukamy w następnym obiegu.
          }
        }
        return false
      },
      { timeout: 30_000 },
    )
    .toBe(true)
  return found!
}

// Płaci na hostowanej stronie Stripe Checkout (tryb testowy) kartą 4242 4242 4242 4242 (D12).
// Pola wskazujemy po id i data-testid formularza Stripe, nie po etykietach: strona jest w języku zamówienia (D5).
// Kod pocztowy pojawia się tylko dla kraju, który go wymaga; zapis danych w Link wyłączamy, bo żąda telefonu.
async function payOnStripe(page: Page): Promise<void> {
  await page.waitForURL(/^https:\/\/checkout\.stripe\.com\//, { timeout: 60_000 })
  const form = await stripePaymentFrame(page)
  await form.locator("#payment-numberInput").fill("4242424242424242")
  await form.locator("#payment-expiryInput").fill("12/30")
  await form.locator("#payment-cvcInput").fill("123")
  await form.locator("#payment-nameInput").fill("Jan Kowalski")
  const zip = form.locator("#payment-postalCodeInput")
  if (await zip.isVisible()) await zip.fill("10001")
  const saveInfo = form.locator("#payment-linkOptInInput")
  if ((await saveInfo.count()) > 0 && (await saveInfo.isChecked())) await saveInfo.uncheck()
  await form.locator('[data-testid="payment-form-submit-button"]').click()
}

// Składa zamówienie gościa od karty produktu, przez płatność na stronie Stripe, do podziękowania,
// na którym czeka na status „Opłacone” z webhooka, i zwraca numer zamówienia z adresu /checkout/<numer zamówienia>/thank-you.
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

  // Prawdziwa strona Stripe (ładowanie, płatność, powrót) nie mieści się w domyślnych 30 s testu.
  test.setTimeout(Math.max(test.info().timeout, 120_000))
  await payOnStripe(page)

  // Podziękowanie (powrót ze Stripe): numer zamówienia z adresu.
  await expect(page).toHaveURL(/\/checkout\/DG-[^/]+\/thank-you$/, { timeout: 60_000 })
  const match = new URL(page.url()).pathname.match(/^\/checkout\/([^/]+)\/thank-you$/)
  const orderNumber = match?.[1]
  if (!orderNumber) throw new Error(`Nieoczekiwany adres podziękowania: ${page.url()}`)

  // Zamówienie opłaca webhook Stripe (stripe listen w CI). Strona podziękowania sama odświeża status przez 30 s;
  // gdy webhook przyjdzie później, przeładowujemy ją ręcznie, aż pokaże „Opłacone”.
  const paid = page.getByText("Opłacone", { exact: true })
  try {
    await expect(paid).toBeVisible({ timeout: 35_000 })
  } catch {
    await expect(async () => {
      await page.reload()
      await expect(paid).toBeVisible({ timeout: 3_000 })
    }).toPass({ timeout: 30_000 })
  }
  return decodeURIComponent(orderNumber)
}
