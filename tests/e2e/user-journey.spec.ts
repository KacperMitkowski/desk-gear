import { createHash, randomBytes } from "node:crypto"

import { PrismaPg } from "@prisma/adapter-pg"
import { expect, test, type Page } from "@playwright/test"
import { config } from "dotenv"

import { normalizeSslMode } from "@/lib/db/normalize-ssl-mode"
import { PrismaClient } from "@/lib/generated/prisma/client"

// Gate Fazy 1 (ARCHITECTURE.md §16): gość z koszykiem → rejestracja → login (scalony koszyk)
// → reset hasła → login nowym hasłem. Prereq: `npm run db:seed`.
//
// Surowy token resetu trafia tylko do maila (w CI Resend ma klucz-placeholder) i do logu
// serwera poza produkcją, a w bazie leży jego SHA-256. Po prośbie o reset z UI test podmienia
// więc token usera na własny, którego surową wartość zna. Treść maila pokrywają testy integracyjne.

// Playwright nie ładuje env do process.env — DATABASE_URL bierzemy jak setup testów integracyjnych.
config({ path: [".env.local", ".env"], quiet: true })

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: normalizeSslMode(process.env.DATABASE_URL ?? "") }),
})

// Własny user per run (Date.now()), usuwany w afterAll: kaskada sprząta jego koszyk i tokeny.
const EMAIL = `e2e-journey+${Date.now()}@desk-gear.local`
const PASSWORD = "StareHaslo1234"
const NEW_PASSWORD = "NoweHaslo5678"

test.afterAll(async () => {
  await prisma.user.deleteMany({ where: { email: EMAIL } })
  await prisma.$disconnect()
})

// Jak w cart.spec.ts: pierwsza karta z /products, której PDP ma aktywne „Dodaj do koszyka”.
async function openAddableProduct(page: Page): Promise<string> {
  await page.goto("/products")
  const hrefs = await page
    .locator('a[href^="/products/"]')
    .evaluateAll((links) => links.map((link) => link.getAttribute("href") ?? ""))

  for (const href of new Set(hrefs)) {
    await page.goto(href)
    const addButton = page.getByRole("button", { name: "Dodaj do koszyka" })
    if ((await addButton.count()) === 0 || !(await addButton.isEnabled())) continue
    return (await page.getByRole("heading", { level: 1 }).innerText()).trim()
  }
  throw new Error("Seed nie zawiera produktu z aktywnym „Dodaj do koszyka”")
}

async function logIn(page: Page, password: string) {
  await page.getByLabel("Adres email").fill(EMAIL)
  await page.getByLabel("Hasło", { exact: true }).fill(password)
  await page.getByRole("button", { name: "Zaloguj się" }).click()
  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByRole("button", { name: "Menu użytkownika" })).toBeVisible()
}

async function expectProductInCart(page: Page, name: string) {
  await expect(page.getByRole("link", { name: "Koszyk, liczba produktów: 1" })).toBeVisible()
  await page.goto("/cart")
  await expect(page.getByRole("link", { name, exact: true })).toBeVisible()
  await expect(page.getByRole("spinbutton", { name: `Ilość: ${name}` })).toHaveValue("1")
}

test("gość z koszykiem → rejestracja → login ze scalonym koszykiem → reset hasła → login nowym hasłem", async ({
  page,
}) => {
  // Gość dodaje produkt — koszyk gościa w cookie.
  const name = await openAddableProduct(page)
  await page.getByRole("button", { name: "Dodaj do koszyka" }).click()
  await expect(page.getByText("Dodano do koszyka")).toBeVisible()

  // Rejestracja (bez auto-loginu, redirect na /login) i logowanie scala koszyk gościa.
  await page.goto("/register")
  await page.getByLabel("Adres email").fill(EMAIL)
  await page.getByLabel("Hasło", { exact: true }).fill(PASSWORD)
  await page.getByLabel("Powtórz hasło").fill(PASSWORD)
  await page.getByRole("checkbox").check()
  await page.getByRole("button", { name: "Utwórz konto" }).click()
  await expect(page).toHaveURL(/\/login/)

  await logIn(page, PASSWORD)
  await expectProductInCart(page, name)

  // Wylogowanie — /forgot-password jest tylko dla niezalogowanych.
  await page.getByRole("button", { name: "Menu użytkownika" }).click()
  await page.getByRole("menuitem", { name: "Wyloguj się" }).click()
  await expect(page).toHaveURL(/\/login/)

  await page.goto("/forgot-password")
  await page.getByLabel("Adres email").fill(EMAIL)
  await page.getByRole("button", { name: "Wyślij link" }).click()
  await expect(page.getByText("Sprawdź skrzynkę.", { exact: false })).toBeVisible()

  // Podmiana tokenu z prośby na znany (patrz komentarz na górze pliku).
  const user = await prisma.user.findUniqueOrThrow({ where: { email: EMAIL } })
  const rawToken = randomBytes(32).toString("base64url")
  await prisma.passwordResetToken.deleteMany({ where: { userId: user.id } })
  await prisma.passwordResetToken.create({
    data: {
      userId: user.id,
      tokenHash: createHash("sha256").update(rawToken).digest("hex"),
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    },
  })

  await page.goto(`/reset-password?token=${rawToken}`)
  await page.getByLabel("Nowe hasło").fill(NEW_PASSWORD)
  await page.getByLabel("Powtórz hasło").fill(NEW_PASSWORD)
  await page.getByRole("button", { name: "Zmień hasło" }).click()
  await expect(page).toHaveURL(/\/login/)
  await expect(page.getByText("Hasło zostało zmienione. Zaloguj się nowym hasłem")).toBeVisible()

  // Nowe hasło działa, a koszyk dalej należy do konta.
  await logIn(page, NEW_PASSWORD)
  await expectProductInCart(page, name)
})
