import { PrismaPg } from "@prisma/adapter-pg"
import { expect, test } from "@playwright/test"
import { config } from "dotenv"

import { normalizeSslMode } from "@/lib/db/normalize-ssl-mode"
import { PrismaClient } from "@/lib/generated/prisma/client"

// Admin tworzy produkt w panelu i znajduje go w sklepie (PLP i PDP). Prereq: `npm run db:seed`.
// Playwright nie ładuje env do process.env w specu — DATABASE_URL bierzemy jak user-journey.spec.ts.
config({ path: [".env.local", ".env"], quiet: true })

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: normalizeSslMode(process.env.DATABASE_URL ?? "") }),
})

// Dane admina z seeda (prisma/seed.ts), jak w admin-orders.spec.ts.
const ADMIN_EMAIL = process.env.ADMIN_SEED_EMAIL ?? "admin@desk-gear.local"
const ADMIN_PASSWORD = process.env.ADMIN_SEED_PASSWORD ?? "ChangeMe1234!"

// Unikalne per run: nazwa, slug i SKU (SKU to wielkie litery, cyfry i myślniki, R15).
const RUN = Date.now().toString(36).toUpperCase()
const NAME = `E2E admin ${RUN}`
const SLUG = `e2e-admin-${RUN.toLowerCase()}`
const SKU = `E2E-${RUN}`
const DESCRIPTION =
  "Opis z **pogrubieniem** i _kursywą_, który ma zostać zwykłym tekstem w sklepie."

// Obrazki produktu z seeda sprzed testu obrazków (R6-R10): test je zapisuje przez formularz, więc po nim wracają do bazy
// jak były (te same id, kolejność, alt), a usunięty wiersz wraca z tym samym id.
let seedImages: {
  id: string
  productId: string
  path: string
  alt: string
  position: number
  isPrimary: boolean
}[] = []

// Produkt z testu usuwany po nim samym (D14); kaskada sprząta jego warianty.
test.afterAll(async () => {
  await prisma.product.deleteMany({ where: { slug: SLUG } })
  if (seedImages.length > 0) {
    await prisma.productImage.deleteMany({ where: { productId: seedImages[0]!.productId } })
    await prisma.productImage.createMany({ data: seedImages })
  }
  await prisma.$disconnect()
})

test("admin tworzy produkt", async ({ page }) => {
  // Pierwsze wejścia w dev kompilują trasy, stąd dłuższy limit całego testu.
  test.setTimeout(120_000)

  // Logowanie admina: niezalogowany trafia na /login i wraca na /admin.
  await page.goto("/admin")
  await expect(page).toHaveURL(/\/login\?callbackUrl=/)
  await page.getByLabel("Adres email").fill(ADMIN_EMAIL)
  await page.getByLabel("Hasło", { exact: true }).fill(ADMIN_PASSWORD)
  await page.getByRole("button", { name: "Zaloguj się" }).click()
  await expect(page).toHaveURL(/\/admin$/)

  // Lista produktów: przycisk „Dodaj produkt” prowadzi na stronę dodawania (R1).
  await page.goto("/admin/products")
  await page.getByRole("link", { name: "Dodaj produkt", exact: true }).click()
  await expect(page).toHaveURL(/\/admin\/products\/new/, { timeout: 30_000 })
  await expect(page.getByRole("heading", { level: 1, name: "Dodaj produkt" })).toBeVisible()

  // Dane produktu: nazwa, slug (wpisany wprost, nie z nazwy) i kategoria „Klawiatury”.
  await page.getByLabel("Nazwa").fill(NAME)
  await page.getByLabel("Slug").fill(SLUG)
  await page.getByLabel("Kategoria").click()
  await page.getByRole("option", { name: "Klawiatury", exact: true }).click()
  await page.getByLabel("Opis").fill(DESCRIPTION)

  // Pierwszy wariant: SKU, cena z przecinkiem, stan i atrybuty kategorii klawiatury.
  await page.getByLabel("SKU").fill(SKU)
  await page.getByLabel("Cena brutto").fill("149,90")
  await page.getByLabel("Stan magazynowy").fill("5")
  await page.getByLabel("Układ").click()
  await page.getByRole("option", { name: "TKL", exact: true }).click()
  await page.getByLabel("Przełącznik").click()
  await page.getByRole("option", { name: "Brown", exact: true }).click()
  await page.getByLabel("Kolor").fill("Czarny")

  // Zapis: toast „Produkt utworzony” i przejście na stronę edycji nowego produktu (R27).
  await page.getByRole("button", { name: "Zapisz produkt", exact: true }).click()
  await expect(page.getByText("Produkt utworzony", { exact: true })).toBeVisible()
  await expect(page).toHaveURL(/\/admin\/products\/(?!new(\?|$))[^/?]+/, { timeout: 30_000 })
  await expect(page.getByRole("heading", { level: 1, name: NAME, exact: true })).toBeVisible()

  // Sklep: produkt jest na liście (najnowsze są pierwsze) i jego PDP pokazuje opis jako zwykły tekst (R29, R30).
  await page.goto("/products")
  const card = page.locator(`a[href="/products/${SLUG}"]`)
  await expect(card).toBeVisible({ timeout: 30_000 })
  await card.click()
  await expect(page).toHaveURL(new RegExp(`/products/${SLUG}$`))
  await expect(page.getByRole("heading", { level: 1, name: NAME, exact: true })).toBeVisible()
  await expect(page.getByText(DESCRIPTION, { exact: true })).toBeVisible()
})

test("admin przesuwa obrazek produktu z seeda na pierwsze miejsce i usuwa inny, a sklep pokazuje nowy główny obrazek", async ({
  page,
}) => {
  test.setTimeout(180_000)

  // Produkt z seeda z marką i co najmniej trzema obrazkami (jedna marka w kategorii zawęża listę do jednej strony).
  const product = await prisma.product.findFirstOrThrow({
    where: {
      isActive: true,
      brand: { not: null },
      images: { some: { position: 2, uploadKey: null } },
    },
    select: {
      id: true,
      slug: true,
      name: true,
      brand: true,
      category: { select: { slug: true } },
      images: { orderBy: { position: "asc" } },
    },
  })
  seedImages = product.images
  const [first, second, third, ...rest] = product.images
  // Nowa kolejność po zapisie: drugi przesunięty na początek, trzeci usunięty.
  const expectedPaths = [second!, first!, ...rest].map((image) => image.path)
  const removedPath = third!.path
  const total = product.images.length
  const srcOf = (path: string) => `img[src*="${encodeURIComponent(path)}"]`

  await page.goto("/admin")
  await page.getByLabel("Adres email").fill(ADMIN_EMAIL)
  await page.getByLabel("Hasło", { exact: true }).fill(ADMIN_PASSWORD)
  await page.getByRole("button", { name: "Zaloguj się" }).click()
  await expect(page).toHaveURL(/\/admin$/)

  await page.goto(`/admin/products/${product.id}`)
  await expect(
    page.getByRole("heading", { level: 1, name: product.name, exact: true }),
  ).toBeVisible()
  await page
    .getByRole("button", { name: `Przesuń w lewo, zdjęcie 2 z ${total}`, exact: true })
    .click()
  await page.getByRole("button", { name: `Usuń, zdjęcie 3 z ${total}`, exact: true }).click()
  await page.getByRole("button", { name: "Zapisz produkt", exact: true }).click()
  await expect(page.getByText("Zmiany zapisane", { exact: true })).toBeVisible({ timeout: 30_000 })

  // Karta na liście: nowy obrazek główny (alt ustawiony przy zapisie, R8).
  await page.goto(
    `/products?category=${product.category.slug}&brand=${encodeURIComponent(product.brand!)}`,
  )
  const card = page.locator(`a[href="/products/${product.slug}"]`)
  await expect(card.locator(srcOf(expectedPaths[0]!))).toBeVisible({ timeout: 30_000 })
  await expect(card.getByAltText(`${product.name}, zdjęcie 1`, { exact: true })).toBeVisible()

  // Strona produktu: nowy pierwszy obrazek w galerii, bez usuniętego (R9.2, R10.2).
  await page.goto(`/products/${product.slug}`)
  await expect(
    page.getByTestId("gallery-main").getByAltText(`${product.name}, zdjęcie 1`, { exact: true }),
  ).toBeVisible()
  await expect(page.getByTestId("gallery-main").locator(srcOf(expectedPaths[0]!))).toBeVisible()
  for (const [index, path] of expectedPaths.entries()) {
    await expect(
      page
        .getByRole("button", {
          name: `Pokaż zdjęcie ${index + 1} z ${expectedPaths.length}`,
          exact: true,
        })
        .locator(srcOf(path)),
    ).toHaveCount(1)
  }
  await expect(page.locator(srcOf(removedPath))).toHaveCount(0)
})
