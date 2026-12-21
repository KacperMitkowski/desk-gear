import { PrismaPg } from "@prisma/adapter-pg"
import { expect, test } from "@playwright/test"
import { config } from "dotenv"

import { normalizeSslMode } from "@/lib/db/normalize-ssl-mode"
import { PrismaClient } from "@/lib/generated/prisma/client"

// Sekcja „Opinie” na stronie produktu (R6, R11, R12) w przeglądarce. Własne dane runu (kategoria, dwa produkty,
// 11 użytkowników z opiniami), sprzątane w afterAll: kaskada usuwa opinie razem z użytkownikami i produktami.

// Playwright nie ładuje env do process.env: DATABASE_URL bierzemy jak setup testów integracyjnych.
config({ path: [".env.local", ".env"], quiet: true })

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: normalizeSslMode(process.env.DATABASE_URL ?? "") }),
})

const RUN = Date.now()
const CATEGORY_SLUG = `e2e-reviews-${RUN}`
const REVIEWED_SLUG = `e2e-reviews-with-${RUN}`
const EMPTY_SLUG = `e2e-reviews-without-${RUN}`
const EMAIL_PREFIX = `e2e-reviews-${RUN}-`
const REVIEW_COUNT = 11
const ORDER_NUMBER_PREFIX = `E2E-RV-${RUN}-`
const ATTRS = { categoryType: "keyboard", layout: "TKL", switch: "Brown", color: "Czarny" }

test.beforeAll(async () => {
  const category = await prisma.category.create({
    data: { slug: CATEGORY_SLUG, name: "E2E opinie" },
  })
  const [reviewed] = (await Promise.all(
    [REVIEWED_SLUG, EMPTY_SLUG].map((slug) =>
      prisma.product.create({
        data: {
          slug,
          name: slug,
          description: "Opis.",
          categoryId: category.id,
          variants: {
            create: [{ sku: `SKU-${slug}`, attributes: ATTRS, priceGross: "99", stockQuantity: 5 }],
          },
        },
      }),
    ),
  )) as [{ id: string }, unknown]
  await prisma.user.createMany({
    data: Array.from({ length: REVIEW_COUNT }, (_, i) => ({
      email: `${EMAIL_PREFIX}${i}@desk-gear.local`,
      passwordHash: "test-not-a-real-hash",
    })),
  })
  const users = await prisma.user.findMany({
    where: { email: { startsWith: EMAIL_PREFIX } },
    orderBy: { email: "asc" },
  })
  // Opinia numer 0 jest najstarsza: trafia na drugą stronę.
  await prisma.review.createMany({
    data: users.map((user, i) => ({
      userId: user.id,
      productId: reviewed.id,
      rating: (i % 5) + 1,
      text: `Opinia numer ${i} o produkcie.`,
      createdAt: new Date(Date.UTC(2026, 0, 1 + i, 10)),
    })),
  })
})

test.afterAll(async () => {
  // Zamówienia najpierw: ich pozycje trzymają warianty produktów, a usunięcie użytkownika tylko zeruje userId.
  await prisma.order.deleteMany({ where: { orderNumber: { startsWith: ORDER_NUMBER_PREFIX } } })
  await prisma.user.deleteMany({ where: { email: { startsWith: EMAIL_PREFIX } } })
  await prisma.product.deleteMany({ where: { slug: { in: [REVIEWED_SLUG, EMPTY_SLUG] } } })
  await prisma.category.deleteMany({ where: { slug: CATEGORY_SLUG } })
  await prisma.$disconnect()
})

test("produkt z 11 opiniami: pierwsza strona ma 10 najnowszych, „Następna” prowadzi do najstarszej", async ({
  page,
}) => {
  await page.goto(`/products/${REVIEWED_SLUG}`)

  const section = page.getByRole("region", { name: "Opinie" })
  await expect(section.getByRole("heading", { level: 2, name: "Opinie" })).toBeVisible()
  await expect(section.getByRole("listitem")).toHaveCount(10)
  await expect(section.getByRole("listitem").first()).toContainText("Opinia numer 10 o produkcie.")
  await expect(section.getByText("Zweryfikowany zakup").first()).toBeVisible()
  await expect(section.getByText("Opinia numer 0 o produkcie.")).toHaveCount(0)

  await section.getByRole("link", { name: "Następna" }).click()

  await expect(page).toHaveURL(new RegExp(`/products/${REVIEWED_SLUG}\\?reviewsPage=2`))
  await expect(section.getByRole("listitem")).toHaveCount(1)
  await expect(section.getByRole("listitem")).toContainText("Opinia numer 0 o produkcie.")
})

test("produkt bez opinii pokazuje „Brak opinii” i nie pokazuje paginacji", async ({ page }) => {
  await page.goto(`/products/${EMPTY_SLUG}`)

  const section = page.getByRole("region", { name: "Opinie" })
  await expect(section.getByText("Brak opinii")).toBeVisible()
  await expect(section.getByRole("navigation", { name: "Paginacja" })).toHaveCount(0)
})

test("gość widzi, kto może dodać opinię, i link do logowania z powrotem na stronę produktu", async ({
  page,
}) => {
  await page.goto(`/products/${EMPTY_SLUG}`)

  const section = page.getByRole("region", { name: "Opinie" })
  await expect(
    section.getByText("Opinię mogą dodać zalogowani klienci, którzy otrzymali ten produkt."),
  ).toBeVisible()
  const login = section.getByRole("link", { name: "Zaloguj się" })
  await expect(login).toHaveAttribute(
    "href",
    `/login?callbackUrl=${encodeURIComponent(`/products/${EMPTY_SLUG}`)}`,
  )
})

test("zalogowany: bez dostarczonego zamówienia widzi, kto może dodać opinię, a autor widzi blok „Twoja opinia” bez duplikatu na liście", async ({
  page,
}) => {
  const email = `${EMAIL_PREFIX}viewer@desk-gear.local`
  const password = "TestPass1234"
  await page.goto("/register")
  await page.getByLabel("Adres email").fill(email)
  await page.getByLabel("Hasło", { exact: true }).fill(password)
  await page.getByLabel("Powtórz hasło").fill(password)
  await page.getByRole("checkbox").check()
  await page.getByRole("button", { name: "Utwórz konto" }).click()
  await expect(page).toHaveURL(/\/login/)
  await page.getByLabel("Adres email").fill(email)
  await page.getByLabel("Hasło", { exact: true }).fill(password)
  await page.getByRole("button", { name: "Zaloguj się" }).click()
  await expect(page.getByRole("button", { name: "Menu użytkownika" })).toBeVisible()

  await page.goto(`/products/${EMPTY_SLUG}`)
  const section = page.getByRole("region", { name: "Opinie" })
  await expect(
    section.getByText("Opinię może dodać klient, który otrzymał ten produkt."),
  ).toBeVisible()
  await expect(section.getByRole("link", { name: "Zaloguj się" })).toHaveCount(0)

  // Własna opinia konta: blok na górze zamiast informacji, z przyciskami „Edytuj” i „Usuń”, bez powtórzenia na liście.
  const viewer = await prisma.user.findUniqueOrThrow({ where: { email } })
  const reviewed = await prisma.product.findUniqueOrThrow({ where: { slug: REVIEWED_SLUG } })
  await prisma.review.create({
    data: {
      userId: viewer.id,
      productId: reviewed.id,
      rating: 4,
      text: "Moja własna opinia o produkcie.",
    },
  })
  await page.goto(`/products/${REVIEWED_SLUG}`)

  const own = section.getByRole("heading", { level: 3, name: "Twoja opinia" })
  await expect(own).toBeVisible()
  await expect(section.getByText("Moja własna opinia o produkcie.")).toHaveCount(1)
  await expect(
    section.getByText("Opinię może dodać klient, który otrzymał ten produkt."),
  ).toHaveCount(0)
  await expect(section.getByRole("button", { name: "Edytuj" })).toBeVisible()
  await expect(section.getByRole("button", { name: "Usuń" })).toBeVisible()
  // Pierwszy element sekcji po nagłówku to blok autora, nie lista innych opinii.
  await expect(section.getByRole("listitem").first()).toContainText(
    "Moja własna opinia o produkcie.",
  )
  await expect(section.getByRole("listitem")).toHaveCount(11)
})

test("uprawniony klient bez opinii widzi błąd pustego formularza, a po dodaniu opinii widzi ją w bloku „Twoja opinia” zamiast formularza", async ({
  page,
}) => {
  const email = `${EMAIL_PREFIX}writer@desk-gear.local`
  const password = "TestPass1234"
  await page.goto("/register")
  await page.getByLabel("Adres email").fill(email)
  await page.getByLabel("Hasło", { exact: true }).fill(password)
  await page.getByLabel("Powtórz hasło").fill(password)
  await page.getByRole("checkbox").check()
  await page.getByRole("button", { name: "Utwórz konto" }).click()
  await expect(page).toHaveURL(/\/login/)

  // Uprawnienie (R1): własne dostarczone zamówienie z wariantem produktu bez opinii.
  const writer = await prisma.user.findUniqueOrThrow({ where: { email } })
  const variant = await prisma.productVariant.findFirstOrThrow({
    where: { product: { slug: EMPTY_SLUG } },
  })
  await prisma.order.create({
    data: {
      orderNumber: `${ORDER_NUMBER_PREFIX}1`,
      userId: writer.id,
      email,
      status: "DELIVERED",
      subtotal: "99.00",
      shipping: "0.00",
      total: "99.00",
      shippingMethod: "COURIER",
      shippingAddress: {
        fullName: "Jan Kowalski",
        line1: "ul. Testowa 1",
        city: "Warszawa",
        postalCode: "00-001",
        country: "Polska",
      },
      items: {
        create: [
          {
            variantId: variant.id,
            quantity: 1,
            unitPrice: "99.00",
            productNameSnapshot: EMPTY_SLUG,
            variantAttributesSnapshot: ATTRS,
          },
        ],
      },
    },
  })

  await page.getByLabel("Adres email").fill(email)
  await page.getByLabel("Hasło", { exact: true }).fill(password)
  await page.getByRole("button", { name: "Zaloguj się" }).click()
  await expect(page.getByRole("button", { name: "Menu użytkownika" })).toBeVisible()

  await page.goto(`/products/${EMPTY_SLUG}`)
  const section = page.getByRole("region", { name: "Opinie" })
  await section.getByRole("button", { name: "Dodaj opinię" }).click()
  await expect(section.getByText("Wybierz ocenę od 1 do 5 gwiazdek")).toBeVisible()
  await expect(section.getByText("Opinia musi mieć co najmniej 10 znaków")).toBeVisible()

  // Pole radiowe jest ukryte wizualnie (sr-only): użytkownik klika gwiazdkę, czyli etykietę.
  await section
    .locator("label")
    .filter({ has: page.getByRole("radio", { name: "4 z 5" }) })
    .click()
  await section.getByRole("textbox", { name: /Treść opinii/ }).fill("  Moja opinia z formularza.  ")
  await section.getByRole("button", { name: "Dodaj opinię" }).click()

  await expect(section.getByRole("heading", { level: 3, name: "Twoja opinia" })).toBeVisible()
  await expect(section.getByText("Moja opinia z formularza.")).toHaveCount(1)
  await expect(section.getByRole("button", { name: "Dodaj opinię" })).toHaveCount(0)
})
