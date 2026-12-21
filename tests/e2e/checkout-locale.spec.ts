import { expect, test, type Frame, type Page } from "@playwright/test"

// R20: gość z polską przeglądarką i ciasteczkiem `__dg_locale=en` przechodzi kasę po angielsku i trafia na stronę
// Stripe po angielsku. Język strony Stripe pochodzi z zamówienia, nie z przeglądarki. Nie płacimy: test kończy się
// na stronie Stripe. Prereq: `npm run db:seed`.

// Zamiast domyślnego ciasteczka z konfiguracji Playwright (`__dg_locale=pl`) i przeglądarki po polsku.
test.use({
  locale: "pl-PL",
  storageState: {
    cookies: [
      {
        name: "__dg_locale",
        value: "en",
        domain: "localhost",
        path: "/",
        expires: -1,
        httpOnly: false,
        secure: false,
        sameSite: "Lax",
      },
    ],
    origins: [],
  },
})

// Ramka formularza płatności Stripe: Stripe renderuje go w iframe. Szukamy po id pola numeru karty, nie po etykiecie,
// bo etykiety zależą od języka strony.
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

test("guest checkout in English reaches an English Stripe page without paying", async ({
  page,
}) => {
  // Prawdziwa strona Stripe nie mieści się w domyślnych 30 s testu.
  test.setTimeout(Math.max(test.info().timeout, 120_000))

  // Pierwszy produkt z aktywnym „Add to basket” (wersja angielska sklepu).
  await page.goto("/products")
  const productLinks = page.getByRole("main").locator('a[href^="/products/"]')
  await expect(productLinks.first()).toBeVisible()
  const hrefs = await productLinks.evaluateAll((links) =>
    links.map((link) => link.getAttribute("href") ?? ""),
  )

  let name: string | undefined
  for (const href of new Set(hrefs)) {
    await page.goto(href)
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
    const addButton = page.getByRole("button", { name: "Add to basket", exact: true })
    if ((await addButton.count()) === 0 || !(await addButton.isEnabled())) continue
    name = (await page.getByRole("heading", { level: 1 }).innerText()).trim()
    break
  }
  if (!name) throw new Error("Seed nie zawiera produktu z aktywnym „Add to basket”")

  await page.getByRole("button", { name: "Add to basket", exact: true }).click()
  await expect(page.getByText("Added to basket", { exact: true })).toBeVisible()

  await page.goto("/cart")
  await expect(page.getByRole("link", { name, exact: true })).toBeVisible()
  await page.getByRole("link", { name: "Checkout", exact: true }).click()
  await expect(page).toHaveURL("/checkout")

  // Kontakt.
  await expect(page.getByRole("heading", { level: 2, name: "Contact", exact: true })).toBeVisible()
  await page.getByLabel("Email", { exact: true }).fill("guest.en.e2e@example.com")
  await page.getByRole("button", { name: "Next", exact: true }).click()

  // Adres.
  await expect(page.getByRole("heading", { level: 2, name: "Address", exact: true })).toBeVisible()
  await page.getByLabel("Full name", { exact: true }).fill("Jan Kowalski")
  await page.getByLabel("Street and house number", { exact: true }).fill("ul. Testowa 1")
  await page.getByLabel("Postcode", { exact: true }).fill("00-950")
  await page.getByLabel("Town or city", { exact: true }).fill("Warsaw")
  await page.getByRole("button", { name: "Next", exact: true }).click()

  // Podsumowanie i przejście do Stripe bez płacenia.
  await expect(page.getByRole("heading", { level: 2, name: "Summary", exact: true })).toBeVisible()
  await page.getByRole("button", { name: "Place order and pay", exact: true }).click()

  await page.waitForURL(/^https:\/\/checkout\.stripe\.com\//, { timeout: 60_000 })

  // Angielski napis przycisku płatności Stripe („Pay”): dowodzi, że strona Stripe jest po angielsku.
  const form = await stripePaymentFrame(page)
  await expect(form.locator('[data-testid="payment-form-submit-button"]')).toContainText(/\bPay\b/)
})
