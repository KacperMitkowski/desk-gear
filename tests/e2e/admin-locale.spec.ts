import { expect, test } from "@playwright/test"

// Dane admina z seeda (prisma/seed.ts). Prereq: `npm run db:seed`.
const ADMIN_EMAIL = process.env.ADMIN_SEED_EMAIL ?? "admin@desk-gear.local"
const ADMIN_PASSWORD = process.env.ADMIN_SEED_PASSWORD ?? "ChangeMe1234!"

// Zamówienie z seeda o statusie PENDING (prisma/seed.ts, pierwsze z ośmiu zamówień ORD-000001..ORD-000008).
const SEEDED_ORDER = "ORD-000001"
const SEEDED_ORDER_STATUS = "Oczekuje na płatność"

// Panel ma być po polsku przy ciasteczku „en” (R10): tytuł karty, teksty i nazwy statusów. Bez składania zamówienia i Stripe.
test("admin z ciasteczkiem en widzi polski panel na każdej stronie", async ({ page, context }) => {
  // Pięć stron panelu wczytywanych od zera; pierwsze wejście na trasę w dev kompiluje ją, stąd dłuższy limit.
  test.setTimeout(120_000)

  // Logowanie idzie przy domyślnym ciasteczku „pl” z konfiguracji Playwright.
  await page.goto("/login")
  await page.getByLabel("Adres email").fill(ADMIN_EMAIL)
  await page.getByLabel("Hasło", { exact: true }).fill(ADMIN_PASSWORD)
  await page.getByRole("button", { name: "Zaloguj się" }).click()
  await expect(page).not.toHaveURL(/\/login/)

  // Od tej chwili język żądania to angielski. Każda strona wczytywana od zera (page.goto), bez klikania po panelu.
  await context.addCookies([
    { name: "__dg_locale", value: "en", domain: "localhost", path: "/", sameSite: "Lax" },
  ])

  // R10.1: pulpit.
  await page.goto("/admin")
  await expect(page).toHaveTitle("Panel administracyjny")
  await expect(
    page.getByRole("heading", { level: 1, name: "Panel administracyjny", exact: true }),
  ).toBeVisible()
  await expect(page.getByText("Zamówienia dziś", { exact: true })).toBeVisible()
  await expect(
    page.getByRole("heading", { name: "Zamówienia według statusu", exact: true }),
  ).toBeVisible()
  await expect(
    page.getByRole("heading", { name: "Niski stan magazynowy", exact: true }),
  ).toBeVisible()
  for (const status of [
    "Oczekuje na płatność",
    "Opłacone",
    "W realizacji",
    "Wysłane",
    "Dostarczone",
    "Anulowane",
  ]) {
    await expect(page.getByText(status, { exact: true })).toBeVisible()
  }

  // R10.2: lista zamówień, z filtrem po numerze z seeda, żeby wiersz z nazwą statusu był na ekranie.
  await page.goto(`/admin/orders?q=${SEEDED_ORDER}`)
  await expect(page).toHaveTitle("Zamówienia")
  await expect(
    page.getByRole("heading", { level: 1, name: "Zamówienia", exact: true }),
  ).toBeVisible()
  await expect(page.getByLabel("Szukaj po numerze lub e-mailu", { exact: true })).toBeVisible()
  const orders = page.getByRole("table", { name: "Lista zamówień", exact: true })
  for (const column of ["Numer", "Data złożenia", "E-mail", "Status", "Kwota"]) {
    await expect(orders.getByRole("columnheader", { name: column, exact: true })).toBeVisible()
  }
  await expect(orders.getByRole("row").filter({ hasText: SEEDED_ORDER })).toContainText(
    SEEDED_ORDER_STATUS,
  )

  // R10.3: szczegóły zamówienia z seeda.
  await page.goto(`/admin/orders/${SEEDED_ORDER}`)
  await expect(page).toHaveTitle(`Zamówienie ${SEEDED_ORDER}`)
  await expect(
    page.getByRole("heading", { level: 1, name: `Zamówienie ${SEEDED_ORDER}`, exact: true }),
  ).toBeVisible()
  await expect(page.getByRole("link", { name: "Wróć do zamówień", exact: true })).toBeVisible()
  await expect(page.getByText("Klient", { exact: true })).toBeVisible()
  const status = page.getByText("Status", { exact: true }).locator("xpath=following-sibling::dd[1]")
  await expect(status).toHaveText(SEEDED_ORDER_STATUS)
  await expect(page.getByRole("region", { name: "Zmień status", exact: true })).toBeVisible()

  // R10.4: lista produktów.
  await page.goto("/admin/products")
  await expect(page).toHaveTitle("Produkty")
  await expect(page.getByRole("heading", { level: 1, name: "Produkty", exact: true })).toBeVisible()
  await expect(page.getByRole("link", { name: "Dodaj produkt", exact: true })).toBeVisible()
  const products = page.getByRole("table", { name: "Lista produktów", exact: true })
  for (const column of [
    "Nazwa",
    "Kategoria",
    "Marka",
    "Warianty",
    "Cena od-do",
    "Stan magazynowy",
    "Status",
    "Data utworzenia",
  ]) {
    await expect(products.getByText(column, { exact: true }).first()).toBeVisible()
  }

  // R10.5: formularz nowego produktu.
  await page.goto("/admin/products/new")
  await expect(page).toHaveTitle("Dodaj produkt")
  await expect(
    page.getByRole("heading", { level: 1, name: "Dodaj produkt", exact: true }),
  ).toBeVisible()
  await expect(page.getByRole("link", { name: "Wróć do produktów", exact: true })).toBeVisible()
  // Etykiety pól wymaganych mają gwiazdkę („Nazwa *”), więc dopasowanie po fragmencie.
  await expect(page.getByLabel("Nazwa")).toBeVisible()
  await expect(page.getByLabel("Slug")).toBeVisible()
  await expect(page.getByLabel("Marka", { exact: true })).toBeVisible()
  await expect(page.getByRole("button", { name: "Zapisz produkt", exact: true })).toBeVisible()
})
