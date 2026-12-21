import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { PAGINATION_SIZE } from "@/features/products/constants"
import { findMany, getFilterOptions } from "@/features/products/repositories/product.repository"
import { listProductsSchema } from "@/features/products/schemas"
import { prisma } from "@/lib/db/prisma"

// Integration test repozytorium — odpala się na realnej bazie z seedem (prisma/seed.ts, faker.seed(42)).
// Nie mockujemy Prismy: sprawdzamy faktyczne where/orderBy/paginację + mapowanie Decimal → string.
function filters(overrides: Record<string, unknown> = {}) {
  return listProductsSchema.parse(overrides)
}

afterAll(async () => {
  await prisma.$disconnect()
})

describe("product.repository.findMany (real DB + seed)", () => {
  it("bez filtrów: max PAGE_SIZE pozycji, total = liczba aktywnych produktów z wariantem", async () => {
    const { items, total } = await findMany(filters())
    const activeCount = await prisma.product.count({
      where: { isActive: true, variants: { some: {} } },
    })

    expect(total).toBe(activeCount)
    expect(items.length).toBeGreaterThan(0)
    expect(items.length).toBeLessThanOrEqual(PAGINATION_SIZE)
    // Decimal zmapowany na string X.YY (Money), nie wycieka Prisma.Decimal.
    for (const item of items) {
      expect(item.priceFrom).toMatch(/^\d+\.\d{2}$/)
    }
  })

  it("po kategorii: total = liczba aktywnych produktów w tej kategorii", async () => {
    const slug = "keyboards"
    const { total } = await findMany(filters({ category: slug }))
    const expected = await prisma.product.count({
      where: { isActive: true, variants: { some: {} }, category: { slug } },
    })

    expect(expected).toBeGreaterThan(0)
    expect(total).toBe(expected)
  })

  it("wiele kategorii i marek: wartości w filtrze łączy LUB, filtry między sobą ORAZ", async () => {
    const category = ["keyboards", "mice"]
    const rows = await prisma.product.findMany({
      where: {
        isActive: true,
        variants: { some: {} },
        category: { slug: { in: category } },
        brand: { not: null },
      },
      select: { brand: true },
      distinct: ["brand"],
      orderBy: { brand: "asc" },
      take: 2,
    })
    const brand = rows.map((row) => row.brand as string)
    expect(brand).toHaveLength(2)

    const { total } = await findMany(filters({ category, brand }))
    const expected = await prisma.product.count({
      where: {
        isActive: true,
        variants: { some: {} },
        AND: [
          { OR: category.map((slug) => ({ category: { slug } })) },
          { OR: brand.map((name) => ({ brand: name })) },
        ],
      },
    })

    expect(total).toBe(expected)
    const single = await findMany(filters({ category, brand: [brand[0]] }))
    expect(total).toBeGreaterThan(single.total)
  })

  it("przedział cen: total zgodny z liczbą produktów mających wariant w przedziale", async () => {
    const priceMin = 200
    const priceMax = 600
    const { items, total } = await findMany(filters({ priceMin, priceMax }))
    const expected = await prisma.product.count({
      where: {
        isActive: true,
        variants: { some: { priceGross: { gte: priceMin, lte: priceMax } } },
      },
    })

    expect(total).toBe(expected)
    expect(items.length).toBeLessThanOrEqual(PAGINATION_SIZE)
  })

  it("paginacja: strona 2 rozłączna ze stroną 1, total identyczny", async () => {
    const page1 = await findMany(filters({ page: 1 }))

    if (page1.total <= PAGINATION_SIZE) {
      // Za mało danych na drugą stronę — weryfikujemy tylko spójność strony 1.
      expect(page1.items.length).toBe(page1.total)
      return
    }

    const page2 = await findMany(filters({ page: 2 }))
    expect(page2.total).toBe(page1.total)

    const idsOnPage1 = new Set(page1.items.map((i) => i.id))
    for (const item of page2.items) {
      expect(idsOnPage1.has(item.id)).toBe(false)
    }
  })

  it("sortowanie price-asc: priceFrom rosnąco w obrębie strony", async () => {
    const { items } = await findMany(filters({ sort: "price-asc" }))
    const prices = items.map((i) => Number(i.priceFrom))
    const sorted = [...prices].sort((a, b) => a - b)
    expect(prices).toEqual(sorted)
  })

  it("pusty wynik: nieistniejąca kategoria → items=[] total=0", async () => {
    const { items, total } = await findMany(filters({ category: "nieistnieje-xyz" }))
    expect(items).toEqual([])
    expect(total).toBe(0)
  })
})

describe("product.repository.getFilterOptions (real DB + seed)", () => {
  it("zwraca kategorie-liście z produktami oraz listę marek", async () => {
    const { categories, brands } = await getFilterOptions()

    expect(categories.length).toBeGreaterThan(0)
    expect(brands.length).toBeGreaterThan(0)
    expect(categories.some((c) => c.slug === "keyboards")).toBe(true)
  })
})

// Średnia i liczba opinii na liście (R10, R11, D7) na realnej bazie: własna kategoria i produkty testu, sprzątane przed i po.
const RATING_CATEGORY_SLUG = "products-repo-ratings"
const RATING_PRODUCT_PREFIX = "products-repo-ratings-"
const RATING_EMAIL_PREFIX = "products-repo-ratings-"
const RATING_ATTRS = { categoryType: "keyboard", layout: "TKL", switch: "Brown", color: "Czarny" }

async function purgeRatingData() {
  await prisma.product.deleteMany({ where: { slug: { startsWith: RATING_PRODUCT_PREFIX } } })
  await prisma.user.deleteMany({ where: { email: { startsWith: RATING_EMAIL_PREFIX } } })
  await prisma.category.deleteMany({ where: { slug: RATING_CATEGORY_SLUG } })
}

describe("product.repository.findMany: oceny (real DB)", () => {
  beforeAll(async () => {
    await purgeRatingData()
    const category = await prisma.category.create({
      data: { slug: RATING_CATEGORY_SLUG, name: "Products repo ratings" },
    })
    const create = (slug: string, price: string) =>
      prisma.product.create({
        data: {
          slug: `${RATING_PRODUCT_PREFIX}${slug}`,
          name: slug,
          description: "Opis.",
          categoryId: category.id,
          variants: {
            create: [
              { sku: `PRR-${slug}`, attributes: RATING_ATTRS, priceGross: price, stockQuantity: 1 },
            ],
          },
        },
      })
    const rated = await create("rated", "10.00")
    await create("unrated", "20.00")
    await prisma.user.createMany({
      data: [1, 2, 3].map((i) => ({
        email: `${RATING_EMAIL_PREFIX}${i}@desk-gear.test`,
        passwordHash: "test-not-a-real-hash",
      })),
    })
    const users = await prisma.user.findMany({
      where: { email: { startsWith: RATING_EMAIL_PREFIX } },
      select: { id: true },
    })
    await prisma.review.createMany({
      data: users.map((user, i) => ({
        userId: user.id,
        productId: rated.id,
        rating: [5, 4, 4][i] ?? 5,
        text: "Opinia o klawiaturze, dostatecznie długa, żeby spełnić ograniczenie bazy.",
      })),
    })
  })

  afterAll(purgeRatingData)

  it("pozycje listy niosą średnią i liczbę wszystkich opinii produktu, a produkt bez opinii nic, w obu ścieżkach sortowania", async () => {
    for (const sort of ["newest", "price-asc"] as const) {
      const { items } = await findMany(filters({ category: RATING_CATEGORY_SLUG, sort }))
      const bySlug = new Map(items.map((item) => [item.slug, item.rating]))

      expect(bySlug.get(`${RATING_PRODUCT_PREFIX}rated`)).toEqual({
        average: expect.closeTo(13 / 3, 5),
        count: 3,
      })
      expect(bySlug.get(`${RATING_PRODUCT_PREFIX}unrated`)).toBeNull()
    }
  })
})
