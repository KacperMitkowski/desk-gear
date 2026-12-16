import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest"

import { prisma } from "@/lib/db/prisma"

// Kaskada `onDelete: Cascade` na WishlistItem.userId i WishlistItem.productId (R11).
// Realna baza: Postgres ma sam usunąć wpisy rodzica, a wpisy pozostałych rekordów zostają.

const CATEGORY_SLUG = "wishlist-cascade"
const PRODUCT_SLUG_PREFIX = "wishlist-cascade-"
const EMAILS = ["wishlist-cascade-a@desk-gear.test", "wishlist-cascade-b@desk-gear.test"]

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
    data: { slug: `${PRODUCT_SLUG_PREFIX}${slug}`, name: slug, description: "Opis.", categoryId },
  })
}

beforeAll(async () => {
  await purgeTestData()
  await prisma.category.deleteMany({ where: { slug: CATEGORY_SLUG } })
  const category = await prisma.category.create({
    data: { slug: CATEGORY_SLUG, name: "Wishlist cascade" },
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

describe("WishlistItem – kaskada (R11)", () => {
  it("usunięcie użytkownika usuwa jego wpisy, wpisy innych użytkowników zostają", async () => {
    const [removed, kept] = [await createUser(EMAILS[0]!), await createUser(EMAILS[1]!)]
    const p1 = await createProduct("p1")
    const p2 = await createProduct("p2")
    await prisma.wishlistItem.createMany({
      data: [
        { userId: removed.id, productId: p1.id },
        { userId: removed.id, productId: p2.id },
        { userId: kept.id, productId: p1.id },
        { userId: kept.id, productId: p2.id },
      ],
    })

    await prisma.user.delete({ where: { id: removed.id } })

    const rows = await prisma.wishlistItem.findMany({
      where: { userId: { in: [removed.id, kept.id] } },
      select: { userId: true, productId: true },
    })
    expect(rows).toHaveLength(2)
    expect(rows).toEqual(
      expect.arrayContaining([
        { userId: kept.id, productId: p1.id },
        { userId: kept.id, productId: p2.id },
      ]),
    )
  })

  it("usunięcie produktu usuwa wpisy tego produktu, wpisy innych produktów zostają", async () => {
    const [a, b] = [await createUser(EMAILS[0]!), await createUser(EMAILS[1]!)]
    const removedProduct = await createProduct("removed")
    const keptProduct = await createProduct("kept")
    await prisma.wishlistItem.createMany({
      data: [
        { userId: a.id, productId: removedProduct.id },
        { userId: b.id, productId: removedProduct.id },
        { userId: a.id, productId: keptProduct.id },
        { userId: b.id, productId: keptProduct.id },
      ],
    })

    await prisma.product.delete({ where: { id: removedProduct.id } })

    const rows = await prisma.wishlistItem.findMany({
      where: { productId: { in: [removedProduct.id, keptProduct.id] } },
      select: { userId: true, productId: true },
    })
    expect(rows).toHaveLength(2)
    expect(rows).toEqual(
      expect.arrayContaining([
        { userId: a.id, productId: keptProduct.id },
        { userId: b.id, productId: keptProduct.id },
      ]),
    )
  })
})
