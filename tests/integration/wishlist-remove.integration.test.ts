import { randomUUID } from "node:crypto"
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

// Realna baza (Prisma → DATABASE_URL). Sesja (auth) jest mockowana: next-auth nie działa w node-owym Vitest.
type MockSession = { user: { id: string; role: "ADMIN" | "CUSTOMER" } } | null
const session = vi.hoisted(() => ({ value: null as MockSession }))
vi.mock("@/lib/auth/auth", () => ({
  auth: vi.fn(async () => session.value),
  signIn: vi.fn(),
  signOut: vi.fn(),
}))

const revalidatePath = vi.hoisted(() => vi.fn())
vi.mock("next/cache", () => ({ revalidatePath }))

import { removeFromWishlistAction } from "@/features/wishlist/actions/remove-from-wishlist.action"
import { prisma } from "@/lib/db/prisma"

const CATEGORY_SLUG = "wishlist-remove"
const PRODUCT_SLUG_PREFIX = "wishlist-remove-"
const EMAILS = {
  customer: "wishlist-remove-customer@desk-gear.test",
  other: "wishlist-remove-other@desk-gear.test",
}
const ATTRS = { categoryType: "keyboard", layout: "TKL", switch: "Brown", color: "Czarny" }

let categoryId: string
let customerId: string
let otherId: string
let firstId: string
let secondId: string
let inactiveId: string

async function purgeTestData() {
  await prisma.user.deleteMany({ where: { email: { in: Object.values(EMAILS) } } })
  await prisma.product.deleteMany({ where: { slug: { startsWith: PRODUCT_SLUG_PREFIX } } })
}

async function createProduct(slug: string, isActive: boolean) {
  return prisma.product.create({
    data: {
      slug: `${PRODUCT_SLUG_PREFIX}${slug}`,
      name: slug,
      description: "Opis.",
      categoryId,
      isActive,
      variants: {
        create: [
          { sku: `WISHLIST-REMOVE-${slug}`, attributes: ATTRS, priceGross: "99", stockQuantity: 5 },
        ],
      },
    },
  })
}

function asCustomer() {
  session.value = { user: { id: customerId, role: "CUSTOMER" } }
}

beforeAll(async () => {
  await purgeTestData()
  await prisma.category.deleteMany({ where: { slug: CATEGORY_SLUG } })
  categoryId = (
    await prisma.category.create({ data: { slug: CATEGORY_SLUG, name: "Wishlist remove" } })
  ).id

  const hash = "test-not-a-real-hash"
  customerId = (await prisma.user.create({ data: { email: EMAILS.customer, passwordHash: hash } }))
    .id
  otherId = (await prisma.user.create({ data: { email: EMAILS.other, passwordHash: hash } })).id

  firstId = (await createProduct("first", true)).id
  secondId = (await createProduct("second", true)).id
  inactiveId = (await createProduct("inactive", false)).id
})

beforeEach(() => {
  session.value = null
  revalidatePath.mockClear()
})

afterEach(async () => {
  await prisma.wishlistItem.deleteMany({ where: { userId: { in: [customerId, otherId] } } })
})

afterAll(async () => {
  await purgeTestData()
  await prisma.category.deleteMany({ where: { slug: CATEGORY_SLUG } })
  await prisma.$disconnect()
})

describe("removeFromWishlistAction", () => {
  it("usuwa tylko wpis klienta dla tego produktu, wpisy innych produktów i użytkowników zostają (R2)", async () => {
    await prisma.wishlistItem.createMany({
      data: [
        { userId: customerId, productId: firstId },
        { userId: customerId, productId: secondId },
        { userId: otherId, productId: firstId },
      ],
    })
    asCustomer()

    const result = await removeFromWishlistAction({ productId: firstId })

    expect(result).toEqual({ status: "success", data: null })
    expect(revalidatePath).toHaveBeenCalledWith("/account/wishlist")
    const customerRows = await prisma.wishlistItem.findMany({ where: { userId: customerId } })
    expect(customerRows.map((r) => r.productId)).toEqual([secondId])
    expect(
      await prisma.wishlistItem.count({ where: { userId: otherId, productId: firstId } }),
    ).toBe(1)
  })

  it("usunięcie produktu spoza listy kończy się sukcesem (R6, D2)", async () => {
    asCustomer()

    const result = await removeFromWishlistAction({ productId: firstId })

    expect(result).toEqual({ status: "success", data: null })
    expect(await prisma.wishlistItem.count({ where: { userId: customerId } })).toBe(0)
  })

  it("usuwa wpis produktu wyłączonego (R8.1) i kończy sukcesem dla nieistniejącego productId (R8.2)", async () => {
    await prisma.wishlistItem.create({ data: { userId: customerId, productId: inactiveId } })
    asCustomer()

    const inactive = await removeFromWishlistAction({ productId: inactiveId })
    const missing = await removeFromWishlistAction({ productId: randomUUID() })

    expect(inactive).toEqual({ status: "success", data: null })
    expect(missing).toEqual({ status: "success", data: null })
    expect(await prisma.wishlistItem.count({ where: { userId: customerId } })).toBe(0)
  })
})
