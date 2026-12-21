import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest"

import { findMany } from "@/features/products/repositories/product.repository"
import { listProductsSchema } from "@/features/products/schemas"
import { prisma } from "@/lib/db/prisma"

// Kaskada `onDelete: Cascade` na Review.userId i Review.productId (R16) oraz opinie
// produktu nieaktywnego, które zostają w bazie, a lista go nie pokazuje (R17).
// 404 strony produktu nieaktywnego sprawdza test jednostkowy product.service.get-by-slug.test.ts.
// Realna baza: Postgres ma sam usunąć opinie rodzica, a opinie pozostałych rekordów zostają.

const CATEGORY_SLUG = "review-cascade"
const PRODUCT_SLUG_PREFIX = "review-cascade-"
const EMAILS = ["review-cascade-a@desk-gear.test", "review-cascade-b@desk-gear.test"]
const ATTRS = { categoryType: "keyboard", layout: "TKL", switch: "Brown", color: "Czarny" }
const TEXT = "Dobra klawiatura, polecam."

let categoryId: string

async function purgeTestData() {
  await prisma.user.deleteMany({ where: { email: { in: EMAILS } } })
  await prisma.product.deleteMany({ where: { slug: { startsWith: PRODUCT_SLUG_PREFIX } } })
}

async function createUser(email: string) {
  return prisma.user.create({ data: { email, passwordHash: "test-not-a-real-hash" } })
}

async function createProduct(slug: string) {
  return prisma.product.create({
    data: {
      slug: `${PRODUCT_SLUG_PREFIX}${slug}`,
      name: slug,
      description: "Opis.",
      categoryId,
      variants: {
        create: [
          { sku: `REVIEW-CASCADE-${slug}`, attributes: ATTRS, priceGross: "99", stockQuantity: 5 },
        ],
      },
    },
  })
}

beforeAll(async () => {
  await purgeTestData()
  await prisma.category.deleteMany({ where: { slug: CATEGORY_SLUG } })
  const category = await prisma.category.create({
    data: { slug: CATEGORY_SLUG, name: "Review cascade" },
  })
  categoryId = category.id
})

afterEach(async () => {
  await purgeTestData()
})

afterAll(async () => {
  await purgeTestData()
  await prisma.category.deleteMany({ where: { slug: CATEGORY_SLUG } })
  await prisma.$disconnect()
})

describe("Review – kaskada (R16) i produkt nieaktywny (R17)", () => {
  it("usunięcie użytkownika usuwa jego opinie, opinie innych użytkowników zostają", async () => {
    const [removed, kept] = [await createUser(EMAILS[0]!), await createUser(EMAILS[1]!)]
    const p1 = await createProduct("p1")
    const p2 = await createProduct("p2")
    await prisma.review.createMany({
      data: [
        { userId: removed.id, productId: p1.id, rating: 4, text: TEXT },
        { userId: removed.id, productId: p2.id, rating: 2, text: TEXT },
        { userId: kept.id, productId: p1.id, rating: 5, text: TEXT },
      ],
    })

    await prisma.user.delete({ where: { id: removed.id } })

    const rows = await prisma.review.findMany({
      where: { productId: { in: [p1.id, p2.id] } },
      select: { userId: true, productId: true },
    })
    expect(rows).toEqual([{ userId: kept.id, productId: p1.id }])
  })

  it("usunięcie produktu usuwa jego opinie, opinie innych produktów zostają", async () => {
    const [a, b] = [await createUser(EMAILS[0]!), await createUser(EMAILS[1]!)]
    const removedProduct = await createProduct("removed")
    const keptProduct = await createProduct("kept")
    await prisma.review.createMany({
      data: [
        { userId: a.id, productId: removedProduct.id, rating: 3, text: TEXT },
        { userId: b.id, productId: removedProduct.id, rating: 1, text: TEXT },
        { userId: a.id, productId: keptProduct.id, rating: 5, text: TEXT },
      ],
    })

    await prisma.product.delete({ where: { id: removedProduct.id } })

    const rows = await prisma.review.findMany({
      where: { productId: { in: [removedProduct.id, keptProduct.id] } },
      select: { userId: true, productId: true },
    })
    expect(rows).toEqual([{ userId: a.id, productId: keptProduct.id }])
  })

  it("po dezaktywacji produktu jego opinie zostają, a lista go nie pokazuje", async () => {
    const user = await createUser(EMAILS[0]!)
    const product = await createProduct("deactivated")
    await prisma.review.create({
      data: { userId: user.id, productId: product.id, rating: 4, text: TEXT },
    })
    const listFilters = listProductsSchema.parse({ category: CATEGORY_SLUG })

    const listedBefore = await findMany(listFilters)
    expect(listedBefore.items.map((item) => item.id)).toContain(product.id)

    await prisma.product.update({ where: { id: product.id }, data: { isActive: false } })

    const stored = await prisma.review.findMany({
      where: { productId: product.id },
      select: { rating: true, text: true },
    })
    expect(stored).toEqual([{ rating: 4, text: TEXT }])

    const listedAfter = await findMany(listFilters)
    expect(listedAfter.items.map((item) => item.id)).not.toContain(product.id)
  })
})
