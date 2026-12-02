import { expect, test } from "@playwright/test"

// Dane admina z seeda (prisma/seed.ts). Prereq: `npm run db:seed`.
const ADMIN_EMAIL = process.env.ADMIN_SEED_EMAIL ?? "admin@desk-gear.local"
const ADMIN_PASSWORD = process.env.ADMIN_SEED_PASSWORD ?? "ChangeMe1234!"

test("link „Przypomnij hasło” z /login prowadzi na /forgot-password", async ({ page }) => {
  await page.goto("/login")

  await page.getByRole("link", { name: "Przypomnij hasło" }).click()

  await expect(page).toHaveURL(/\/forgot-password$/)
})

test("/forgot-password: layout auth bez zakładek, pole email i przycisk", async ({ page }) => {
  await page.goto("/forgot-password")

  await expect(page.getByText("Nie pamiętasz hasła? Wyślemy Ci link do zmiany")).toBeVisible()
  await expect(page.getByLabel("Adres email")).toBeVisible()
  await expect(page.getByRole("button", { name: "Wyślij link" })).toBeVisible()
  await expect(page.getByRole("link", { name: "Wróć do logowania" })).toHaveAttribute(
    "href",
    "/login",
  )
  await expect(page.getByRole("link", { name: "Utwórz konto" })).toHaveCount(0)
})

test("niepoprawny email → błąd walidacji przy polu, bez potwierdzenia", async ({ page }) => {
  await page.goto("/forgot-password")

  await page.getByLabel("Adres email").fill("to-nie-jest-email")
  await page.getByRole("button", { name: "Wyślij link" }).click()

  await expect(page.getByText("Nieprawidłowy adres email")).toBeVisible()
  await expect(page.getByText("Sprawdź skrzynkę.")).toHaveCount(0)
})

test("poprawny email nieistniejącego konta → komunikat „Sprawdź skrzynkę” i link powrotu", async ({
  page,
}) => {
  const email = `brak-konta-${Date.now()}@desk-gear.local`
  await page.goto("/forgot-password")

  await page.getByLabel("Adres email").fill(email)
  await page.getByRole("button", { name: "Wyślij link" }).click()

  await expect(
    page.getByText(
      `Sprawdź skrzynkę. Jeśli konto z adresem ${email} istnieje, wysłaliśmy link do zmiany hasła. Link jest ważny 60 minut.`,
    ),
  ).toBeVisible()
  await expect(page.getByLabel("Adres email")).toHaveCount(0)
  await expect(page.getByRole("link", { name: "Wróć do logowania" })).toHaveAttribute(
    "href",
    "/login",
  )
})

test("zalogowany użytkownik na /forgot-password trafia na /", async ({ page }) => {
  await page.goto("/login")
  await page.getByLabel("Adres email").fill(ADMIN_EMAIL)
  await page.getByLabel("Hasło", { exact: true }).fill(ADMIN_PASSWORD)
  await page.getByRole("button", { name: "Zaloguj się" }).click()
  await expect(page.getByRole("button", { name: "Menu użytkownika" })).toBeVisible()

  await page.goto("/forgot-password")

  await expect(page).toHaveURL(/\/$/)
})

for (const [opis, url] of [
  ["z niepoprawnym tokenem", "/reset-password?token=zly"],
  ["bez tokenu", "/reset-password"],
] as const) {
  test(`/reset-password ${opis} → komunikat o nieprawidłowym linku zamiast formularza`, async ({
    page,
  }) => {
    await page.goto(url)

    await expect(page.getByText("Link jest nieprawidłowy lub wygasł")).toBeVisible()
    await expect(page.getByRole("link", { name: "Wyślij nowy link" })).toHaveAttribute(
      "href",
      "/forgot-password",
    )
    await expect(page.getByText("Ustaw nowe hasło do swojego konta")).toBeVisible()
    await expect(page.getByRole("link", { name: "Wróć do logowania" })).toHaveAttribute(
      "href",
      "/login",
    )
    await expect(page.getByRole("link", { name: "Utwórz konto" })).toHaveCount(0)
    await expect(page.getByLabel("Nowe hasło")).toHaveCount(0)
  })
}

test("zalogowany użytkownik na /reset-password trafia na /", async ({ page }) => {
  await page.goto("/login")
  await page.getByLabel("Adres email").fill(ADMIN_EMAIL)
  await page.getByLabel("Hasło", { exact: true }).fill(ADMIN_PASSWORD)
  await page.getByRole("button", { name: "Zaloguj się" }).click()
  await expect(page.getByRole("button", { name: "Menu użytkownika" })).toBeVisible()

  await page.goto("/reset-password?token=zly")

  await expect(page).toHaveURL(/\/$/)
})
