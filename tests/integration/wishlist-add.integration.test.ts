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

import errors from "@/i18n/pl/common/errors.json"
import { addToWishlistAction } from "@/features/wishlist/actions/add-to-wishlist.action"
import { getWishlistedProductIds } from "@/features/wishlist/services/wishlist.service"
import { prisma } from "@/lib/db/prisma"

const CATEGORY_SLUG = "wishlist-add"
const PRODUCT_SLUG_PREFIX = "wishlist-add-"
const EMAILS = {
  customer: "wishlist-add-customer@desk-gear.test",
  other: "wishlist-add-other@desk-gear.test",
  admin: "wishlist-add-admin@desk-gear.test",
}
const ATTRS = { categoryType: "keyboard", layout: "TKL", switch: "Brown", color: "Czarny" }

let categoryId: string
let customerId: string
let otherId: string
let adminId: string
let availableId: string
let secondAvailableId: string
let inactiveId: string
let noVariantsId: string

async function purgeTestData() {
  await prisma.user.deleteMany({ where: { email: { in: Object.values(EMAILS) } } })
  await prisma.product.deleteMany({ where: { slug: { startsWith: PRODUCT_SLUG_PREFIX } } })
}

async function createProduct(slug: string, opts: { isActive: boolean; withVariant: boolean }) {
  return prisma.product.create({
    data: {
      slug: `${PRODUCT_SLUG_PREFIX}${slug}`,
      name: slug,
      description: "Opis.",
      categoryId,
      isActive: opts.isActive,
      ...(opts.withVariant && {
        variants: {
          create: [
            { sku: `WISHLIST-ADD-${slug}`, attributes: ATTRS, priceGross: "99", stockQuantity: 5 },
          ],
        },
      }),
    },
  })
}

function asUser(id: string, role: "ADMIN" | "CUSTOMER") {
  session.value = { user: { id, role } }
}

beforeAll(async () => {
  await purgeTestData()
  await prisma.category.deleteMany({ where: { slug: CATEGORY_SLUG } })
  categoryId = (
    await prisma.category.create({ data: { slug: CATEGORY_SLUG, name: "Wishlist add" } })
  ).id

  const hash = "test-not-a-real-hash"
  customerId = (await prisma.user.create({ data: { email: EMAILS.customer, passwordHash: hash } }))
    .id
  otherId = (await prisma.user.create({ data: { email: EMAILS.other, passwordHash: hash } })).id
  adminId = (
    await prisma.user.create({ data: { email: EMAILS.admin, passwordHash: hash, role: "ADMIN" } })
  ).id

  availableId = (await createProduct("available", { isActive: true, withVariant: true })).id
  secondAvailableId = (await createProduct("second", { isActive: true, withVariant: true })).id
  inactiveId = (await createProduct("inactive", { isActive: false, withVariant: true })).id
  noVariantsId = (await createProduct("no-variants", { isActive: true, withVariant: false })).id
})

beforeEach(() => {
  session.value = null
})

afterEach(async () => {
  await prisma.wishlistItem.deleteMany({
    where: { userId: { in: [customerId, otherId, adminId] } },
  })
})

afterAll(async () => {
  await purgeTestData()
  await prisma.category.deleteMany({ where: { slug: CATEGORY_SLUG } })
  await prisma.$disconnect()
})

describe("addToWishlistAction", () => {
  it("klient dodaje dostępny produkt (jeden wpis), powtórzone dodanie nie dubluje wpisu (R2, R5)", async () => {
    asUser(customerId, "CUSTOMER")

    const first = await addToWishlistAction({ productId: availableId })
    const second = await addToWishlistAction({ productId: availableId })

    expect(first).toEqual({ status: "success", data: null })
    expect(second).toEqual({ status: "success", data: null })
    expect(revalidatePath).toHaveBeenCalledWith("/account/wishlist")
    const rows = await prisma.wishlistItem.findMany({ where: { userId: customerId } })
    expect(rows.map((r) => r.productId)).toEqual([availableId])
  })

  it("produkt nieaktywny, bez wariantów albo nieistniejący kończy się błędem i nie tworzy wpisu (R7)", async () => {
    asUser(customerId, "CUSTOMER")

    const results = await Promise.all(
      [inactiveId, noVariantsId, randomUUID()].map((productId) =>
        addToWishlistAction({ productId }),
      ),
    )

    for (const result of results) {
      expect(result).toMatchObject({
        status: "error",
        error: { type: "business", message: "errors.WISHLIST_PRODUCT_UNAVAILABLE" },
      })
    }
    expect(errors.WISHLIST_PRODUCT_UNAVAILABLE).toBe("Ten produkt jest niedostępny")
    expect(await prisma.wishlistItem.count({ where: { userId: customerId } })).toBe(0)
  })

  it("admin dodaje produkt jak każdy zalogowany (R10)", async () => {
    asUser(adminId, "ADMIN")

    const result = await addToWishlistAction({ productId: availableId })

    expect(result).toEqual({ status: "success", data: null })
    expect(
      await prisma.wishlistItem.count({ where: { userId: adminId, productId: availableId } }),
    ).toBe(1)
  })
})

describe("getWishlistedProductIds", () => {
  it("zwraca tylko id z listy użytkownika, bez wpisów innych użytkowników (R5)", async () => {
    await prisma.wishlistItem.createMany({
      data: [
        { userId: customerId, productId: availableId },
        { userId: otherId, productId: availableId },
        { userId: otherId, productId: secondAvailableId },
      ],
    })

    const ids = await getWishlistedProductIds(customerId, [
      availableId,
      secondAvailableId,
      inactiveId,
    ])

    expect(ids).toEqual([availableId])
  })
})
