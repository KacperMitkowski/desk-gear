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
