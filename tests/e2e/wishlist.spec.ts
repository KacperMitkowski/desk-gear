import { PrismaPg } from "@prisma/adapter-pg"
import { expect, test, type Page } from "@playwright/test"
import { config } from "dotenv"

import { normalizeSslMode } from "@/lib/db/normalize-ssl-mode"
import { PrismaClient } from "@/lib/generated/prisma/client"

// Przebiegi listy życzeń (R12) w przeglądarce. Prereq: `npm run db:seed` (produkty na /products).
// Zalogowany klient to własne konto tego runu (rejestracja jak w user-journey.spec.ts), usuwane w afterAll;
// kaskada sprząta jego pozycje listy życzeń.

// Playwright nie ładuje env do process.env — DATABASE_URL bierzemy jak setup testów integracyjnych.
config({ path: [".env.local", ".env"], quiet: true })

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: normalizeSslMode(process.env.DATABASE_URL ?? "") }),
})

// Własne konto per run (Date.now()), żeby lista życzeń startowała pusta.
const EMAIL = `e2e-wishlist+${Date.now()}@desk-gear.local`
const PASSWORD = "TestPass1234"

test.afterAll(async () => {
  await prisma.user.deleteMany({ where: { email: EMAIL } })
  await prisma.$disconnect()
})

// Pierwsza karta z /products: zwraca jej adres PDP i nazwę. Serce karty stoi w tym samym kontenerze co link,
// więc pierwsze serce na stronie należy do pierwszej karty.
async function firstProductCard(page: Page): Promise<{ href: string; name: string }> {
  await page.goto("/products")
  const card = page.getByRole("main").locator('a[href^="/products/"]').first()
  await expect(card).toBeVisible()
  const href = (await card.getAttribute("href")) ?? ""
  const name = (await card.locator("h3").innerText()).trim()
  return { href, name }
}

test("zalogowany klient: serce na karcie listy → /account/wishlist → Usuń → serce na PDP puste", async ({
  page,
}) => {
  await page.goto("/register")
  await page.getByLabel("Adres email").fill(EMAIL)
  await page.getByLabel("Hasło", { exact: true }).fill(PASSWORD)
  await page.getByLabel("Powtórz hasło").fill(PASSWORD)
  await page.getByRole("checkbox").check()
  await page.getByRole("button", { name: "Utwórz konto" }).click()
  await expect(page).toHaveURL(/\/login/)

  await page.getByLabel("Adres email").fill(EMAIL)
  await page.getByLabel("Hasło", { exact: true }).fill(PASSWORD)
  await page.getByRole("button", { name: "Zaloguj się" }).click()
  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByRole("button", { name: "Menu użytkownika" })).toBeVisible()

  // Serce na karcie listy produktów.
  const { href, name } = await firstProductCard(page)
  // Serce zmienia się przed odpowiedzią serwera: czekamy na odpowiedź akcji, zanim przejdziemy dalej.
  const added = page.waitForResponse(
    (res) =>
      res.request().method() === "POST" && res.request().headers()["next-action"] !== undefined,
  )
  await page.getByRole("button", { name: "Dodaj do listy życzeń" }).first().click()
  await added
  await expect(page.getByRole("button", { name: "Usuń z listy życzeń" }).first()).toBeVisible()

  // Produkt widoczny na /account/wishlist.
  await page.goto("/account/wishlist")
  await expect(page.getByRole("link", { name, exact: true })).toBeVisible()

  // „Usuń” zdejmuje pozycję z widoku.
  await page.getByRole("button", { name: `Usuń z listy życzeń: ${name}` }).click()
  await expect(page.getByRole("link", { name, exact: true })).toBeHidden()

  // Na stronie produktu serce jest puste (stan z serwera, nie z widoku listy).
  await expect(async () => {
    await page.goto(href)
    await expect(page.getByRole("button", { name: "Dodaj do listy życzeń" })).toBeVisible({
      timeout: 2_000,
    })
  }).toPass({ timeout: 30_000 })
})

test("niezalogowany: serce na karcie listy → /login z callbackUrl", async ({ page }) => {
  await firstProductCard(page)
  await page.getByRole("button", { name: "Dodaj do listy życzeń" }).first().click()

  await expect(page).toHaveURL(/\/login\?callbackUrl=/)
  const callbackUrl = new URL(page.url()).searchParams.get("callbackUrl")
  expect(callbackUrl).toBe("/products")
})
