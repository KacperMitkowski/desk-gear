import { expect, test } from "@playwright/test"

import { placeGuestOrder } from "./helpers/guest-checkout"

// Dane admina z seeda (prisma/seed.ts). Prereq: `npm run db:seed`.
const ADMIN_EMAIL = process.env.ADMIN_SEED_EMAIL ?? "admin@desk-gear.local"
const ADMIN_PASSWORD = process.env.ADMIN_SEED_PASSWORD ?? "ChangeMe1234!"

// Gość składa zamówienie (wspólny helper, D5) i płaci na Stripe; webhook Stripe (stripe listen w CI) oznacza je
// jako opłacone (PENDING -> PAID), więc admin nie klika „Opłacone”. Admin znajduje zamówienie na liście panelu
// i przeprowadza je przez W realizacji -> Wysłane -> Dostarczone. Każda zmiana pokazuje nowy status (R16), a historia
// ma trzy wpisy z e-mailem admina jako autorem (R17).
test("admin processes order", async ({ page }) => {
  const orderNumber = await placeGuestOrder(page)

  // Logowanie admina z panelu: niezalogowany trafia na /login i wraca na /admin.
  await page.goto("/admin")
  await expect(page).toHaveURL(/\/login\?callbackUrl=/)
  await page.getByLabel("Adres email").fill(ADMIN_EMAIL)
  await page.getByLabel("Hasło", { exact: true }).fill(ADMIN_PASSWORD)
  await page.getByRole("button", { name: "Zaloguj się" }).click()
  await expect(page).toHaveURL(/\/admin$/)

  // Lista panelu: szukanie po numerze i otwarcie zamówienia.
  await page.goto("/admin/orders")
  await page.getByLabel("Szukaj po numerze lub e-mailu", { exact: true }).fill(orderNumber)
  await expect(page).toHaveURL(/[?&]q=/)
  await page.getByRole("link", { name: orderNumber, exact: true }).click()
  // Pierwsze wejście na szczegóły w dev kompiluje trasę, stąd dłuższy czas oczekiwania.
  await expect(
    page.getByRole("heading", { level: 1, name: `Zamówienie ${orderNumber}`, exact: true }),
  ).toBeVisible({ timeout: 30_000 })

  // Status zamówienia w karcie szczegółów i sekcja „Zmień status”.
  const status = page.getByText("Status", { exact: true }).locator("xpath=following-sibling::dd[1]")
  const actions = page.getByRole("region", { name: "Zmień status", exact: true })
  // Zamówienie jest już opłacone przez webhook, gdy admin je otwiera (placeGuestOrder czeka na „Opłacone”).
  await expect(status).toHaveText("Opłacone")

  await actions.getByRole("button", { name: "W realizacji", exact: true }).click()
  await expect(status).toHaveText("W realizacji")
  await expect(page.getByText("Status zmieniony", { exact: true }).first()).toBeVisible()

  await actions.getByRole("button", { name: "Wysłane", exact: true }).click()
  await expect(status).toHaveText("Wysłane")

  await actions.getByRole("button", { name: "Dostarczone", exact: true }).click()
  await expect(status).toHaveText("Dostarczone")

  // Status końcowy: bez przycisków zmiany, tylko komunikat.
  await expect(actions.getByRole("button")).toHaveCount(0)
  await expect(actions.getByText("Brak dostępnych zmian statusu", { exact: true })).toBeVisible()

  // Historia: trzy wpisy z autorem będącym adminem (W realizacji, Wysłane, Dostarczone).
  await expect(page.getByRole("listitem").filter({ hasText: ADMIN_EMAIL })).toHaveCount(3)
})

// Nieznany numer odpowiada prawdziwym HTTP 404 (R2): nad [number] nie może być loading.tsx,
// bo strumieniowanie wysyła 200, zanim notFound() ustawi status.
test("unknown order number answers 404", async ({ page }) => {
  await page.goto("/login")
  await page.getByLabel("Adres email").fill(ADMIN_EMAIL)
  await page.getByLabel("Hasło", { exact: true }).fill(ADMIN_PASSWORD)
  await page.getByRole("button", { name: "Zaloguj się" }).click()
  await expect(page).not.toHaveURL(/\/login/)

  const response = await page.goto("/admin/orders/ORD-999999")
  expect(response?.status()).toBe(404)
  await expect(page.getByRole("heading", { name: "Nie znaleźliśmy tej strony" })).toBeVisible()
})
