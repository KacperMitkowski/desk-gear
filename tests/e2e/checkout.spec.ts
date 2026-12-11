import { expect, test } from "@playwright/test"

import { placeGuestOrder } from "./helpers/guest-checkout"

// Prereq: `npm run db:seed`. Gate Fazy 2 (R22): gość przechodzi z koszyka przez trzy kroki kasy
// (Kontakt, Adres, Podsumowanie) do podziękowania. Kroki kasy gościa są we wspólnym helperze (D5).

test("guest checkout", async ({ page }) => {
  await placeGuestOrder(page, {
    requireEmailFirst: true,
    // Podsumowanie: produkt, kurier 0,00 zł i wpisane dane.
    beforeSubmit: async (p, name) => {
      await expect(p.getByText(name, { exact: true })).toBeVisible()
      await expect(p.getByText(/^Kurier: 0,00\s+zł$/)).toBeVisible()
    },
  })

  // Podziękowanie: nagłówek i status „Oczekuje na płatność”.
  await expect(
    page.getByRole("heading", { level: 1, name: "Dziękujemy za zamówienie", exact: true }),
  ).toBeVisible()
  await expect(page.getByText("Oczekuje na płatność", { exact: true })).toBeVisible()

  // Po złożeniu zamówienia koszyk jest pusty: licznik w nagłówku bez liczby pozycji.
  await expect(
    page.getByRole("link", { name: "Koszyk, liczba produktów: 0", exact: true }),
  ).toBeVisible()
})

test("guest checkout with invoice and a separate invoice address", async ({ page }) => {
  await placeGuestOrder(page, {
    email: "gosc.faktura.e2e@example.com",
    invoice: {
      company: "Firma Testowa Sp. z o.o.",
      nip: "123-456-32-18",
      separateAddress: { street: "ul. Fakturowa 5", postalCode: "00-001", city: "Kraków" },
    },
    // Podsumowanie: firma, znormalizowany NIP i adres do faktury różny od adresu dostawy.
    beforeSubmit: async (p) => {
      await expect(p.getByRole("heading", { level: 3, name: "Faktura", exact: true })).toBeVisible()
      await expect(p.getByText("Firma Testowa Sp. z o.o.", { exact: true })).toBeVisible()
      await expect(p.getByText("NIP: 1234563218", { exact: true })).toBeVisible()
      await expect(p.getByText("ul. Fakturowa 5", { exact: true })).toBeVisible()
      await expect(p.getByText("00-001 Kraków", { exact: true })).toBeVisible()
    },
  })

  // Podziękowanie: wpis „Faktura” z zapisanego zamówienia.
  await expect(
    page.getByRole("heading", { level: 1, name: "Dziękujemy za zamówienie", exact: true }),
  ).toBeVisible()
  await expect(page.getByText("Oczekuje na płatność", { exact: true })).toBeVisible()
  await expect(page.getByText("Faktura", { exact: true })).toBeVisible()
  await expect(page.getByText("Firma Testowa Sp. z o.o.", { exact: true })).toBeVisible()
  await expect(page.getByText("NIP: 1234563218", { exact: true })).toBeVisible()
  await expect(page.getByText("ul. Fakturowa 5", { exact: true })).toBeVisible()
  await expect(page.getByText("00-001 Kraków", { exact: true })).toBeVisible()
})
