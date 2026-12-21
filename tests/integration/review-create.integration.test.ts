import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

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

import { createReviewAction } from "@/features/reviews/actions/create-review.action"
import { prisma } from "@/lib/db/prisma"

// Zapis opinii przez createReviewAction na prawdziwej bazie (R2-R4, R9, R10): zapis z przyciętym tekstem, reguły
// odrzucenia i naruszenie unikalności userId+productId przy równoległych zapisach. Dane własne testu, sprzątane
// przed i po.

const CATEGORY_SLUG = "review-create"
const PRODUCT_SLUG_PREFIX = "review-create-"
const EMAIL_PREFIX = "review-create-"
const EMAIL_DOMAIN = "@desk-gear.test"
const ORDER_NUMBER_PREFIX = "RC-ORD-"
const ADDRESS = {
  fullName: "Jan Kowalski",
  line1: "ul. Testowa 1",
  city: "Warszawa",
  postalCode: "00-001",
  country: "Polska",
}
const ATTRS = { categoryType: "keyboard", layout: "TKL", switch: "Brown", color: "Czarny" }
const VALID_TEXT = "Cicha i solidna klawiatura."

const ACTIVE_SLUG = `${PRODUCT_SLUG_PREFIX}active`
const INACTIVE_SLUG = `${PRODUCT_SLUG_PREFIX}inactive`

let categoryId: string
const users = { buyer: "", racer: "", noOrder: "" }

async function purgeTestData() {
  // Zamówienia najpierw: pozycje zamówień trzymają warianty produktów; opinie znikają kaskadą z użytkownikami.
  await prisma.order.deleteMany({ where: { orderNumber: { startsWith: ORDER_NUMBER_PREFIX } } })
  await prisma.user.deleteMany({ where: { email: { startsWith: EMAIL_PREFIX } } })
  await prisma.product.deleteMany({ where: { slug: { startsWith: PRODUCT_SLUG_PREFIX } } })
}

async function createProduct(slug: string, isActive: boolean) {
  return prisma.product.create({
    data: {
      slug,
      name: slug,
      description: "Opis.",
      categoryId,
      isActive,
      variants: {
        create: [{ sku: `SKU-${slug}`, attributes: ATTRS, priceGross: "99", stockQuantity: 5 }],
      },
    },
    include: { variants: true },
  })
}

async function createDeliveredOrder(orderNumber: string, userId: string, variantId: string) {
  await prisma.order.create({
    data: {
      orderNumber: `${ORDER_NUMBER_PREFIX}${orderNumber}`,
      userId,
      email: `${EMAIL_PREFIX}order${EMAIL_DOMAIN}`,
      status: "DELIVERED",
      subtotal: "99.00",
      shipping: "0.00",
      total: "99.00",
      shippingMethod: "COURIER",
      shippingAddress: ADDRESS,
      items: {
        create: [
          {
            variantId,
            quantity: 1,
            unitPrice: "99.00",
            productNameSnapshot: "active",
            variantAttributesSnapshot: ATTRS,
          },
        ],
      },
    },
  })
}

function asCustomer(id: string) {
  session.value = { user: { id, role: "CUSTOMER" } }
}

async function reviewsOf(userId: string) {
  return prisma.review.findMany({ where: { userId }, select: { rating: true, text: true } })
}

beforeAll(async () => {
  await purgeTestData()
  await prisma.category.deleteMany({ where: { slug: CATEGORY_SLUG } })
  categoryId = (
    await prisma.category.create({ data: { slug: CATEGORY_SLUG, name: "Review create" } })
  ).id
  const active = await createProduct(ACTIVE_SLUG, true)
  const inactive = await createProduct(INACTIVE_SLUG, false)

  for (const key of Object.keys(users) as (keyof typeof users)[]) {
    users[key] = (
      await prisma.user.create({
        data: {
          email: `${EMAIL_PREFIX}${key}${EMAIL_DOMAIN}`,
          passwordHash: "test-not-a-real-hash",
        },
      })
    ).id
  }
  await createDeliveredOrder("1", users.buyer, active.variants[0]!.id)
  await createDeliveredOrder("2", users.racer, active.variants[0]!.id)
  // Dostarczony produkt, który potem stał się nieaktywny: odrzucenie wynika z produktu, nie z uprawnienia.
  await createDeliveredOrder("3", users.buyer, inactive.variants[0]!.id)
})

beforeEach(() => {
  session.value = null
  revalidatePath.mockReset()
})

afterAll(async () => {
  await purgeTestData()
  await prisma.category.deleteMany({ where: { slug: CATEGORY_SLUG } })
  await prisma.$disconnect()
})

describe("createReviewAction", () => {
  it("zapisuje opinię uprawnionego z przyciętym tekstem i odświeża stronę produktu, a drugiej opinii nie zapisuje (R2, R4, R9.2)", async () => {
    asCustomer(users.buyer)

    const first = await createReviewAction({
      productSlug: ACTIVE_SLUG,
      rating: 4,
      text: `  ${VALID_TEXT}\n `,
    })

    expect(first).toEqual({ status: "success", data: null })
    expect(revalidatePath).toHaveBeenCalledWith(`/products/${ACTIVE_SLUG}`)
    expect(await reviewsOf(users.buyer)).toEqual([{ rating: 4, text: VALID_TEXT }])

    const second = await createReviewAction({
      productSlug: ACTIVE_SLUG,
      rating: 2,
      text: "Druga opinia o tym samym.",
    })

    expect(second).toMatchObject({
      status: "error",
      error: { type: "business", message: "errors.REVIEW_ALREADY_EXISTS" },
    })
    expect(await reviewsOf(users.buyer)).toEqual([{ rating: 4, text: VALID_TEXT }])
  })

  it("z dwóch równoczesnych zapisów tego samego użytkownika jeden przechodzi, drugi kończy się błędem „opinia już jest” (R2, R9.2)", async () => {
    asCustomer(users.racer)
    const input = { productSlug: ACTIVE_SLUG, rating: 5, text: VALID_TEXT }

    const results = await Promise.all([createReviewAction(input), createReviewAction(input)])

    expect(results.filter((result) => result.status === "success")).toHaveLength(1)
    expect(results.find((result) => result.status === "error")).toMatchObject({
      status: "error",
      error: { type: "business", message: "errors.REVIEW_ALREADY_EXISTS" },
    })
    expect(await reviewsOf(users.racer)).toHaveLength(1)
  })

  it("ocena spoza liczb całkowitych 1-5 i tekst spoza 10-2000 znaków po przycięciu to błędy pól walidacji (R3, R4)", async () => {
    asCustomer(users.noOrder)
    const cases = [
      { input: { rating: 0, text: VALID_TEXT }, path: "rating" },
      { input: { rating: 6, text: VALID_TEXT }, path: "rating" },
      { input: { rating: 2.5, text: VALID_TEXT }, path: "rating" },
      { input: { rating: 3, text: "   za mało   " }, path: "text" },
      { input: { rating: 3, text: "a".repeat(2001) }, path: "text" },
    ]

    const results = await Promise.all(
      cases.map(({ input }) => createReviewAction({ productSlug: ACTIVE_SLUG, ...input })),
    )

    results.forEach((result, index) => {
      expect(result).toMatchObject({
        status: "error",
        error: { type: "validation", fieldErrors: [{ path: [cases[index]!.path] }] },
      })
    })
    expect(await reviewsOf(users.noOrder)).toEqual([])
  })

  it("odrzuca użytkownika bez dostarczonego zamówienia, produkt nieaktywny i nieistniejący oraz gościa (R9.1, R9.3, R10)", async () => {
    asCustomer(users.noOrder)
    const notEligible = await createReviewAction({
      productSlug: ACTIVE_SLUG,
      rating: 3,
      text: VALID_TEXT,
    })

    asCustomer(users.buyer)
    const inactive = await createReviewAction({
      productSlug: INACTIVE_SLUG,
      rating: 3,
      text: VALID_TEXT,
    })
    const missing = await createReviewAction({
      productSlug: `${PRODUCT_SLUG_PREFIX}missing`,
      rating: 3,
      text: VALID_TEXT,
    })

    session.value = null
    const guest = await createReviewAction({
      productSlug: ACTIVE_SLUG,
      rating: 3,
      text: VALID_TEXT,
    })

    expect(notEligible).toMatchObject({
      status: "error",
      error: { type: "business", message: "errors.REVIEW_NOT_ELIGIBLE" },
    })
    for (const result of [inactive, missing]) {
      expect(result).toMatchObject({
        status: "error",
        error: { type: "business", message: "errors.REVIEW_PRODUCT_UNAVAILABLE" },
      })
    }
    expect(guest).toMatchObject({
      status: "error",
      error: { type: "auth", message: "errors.UNAUTHORIZED" },
    })
    expect(await reviewsOf(users.noOrder)).toEqual([])
    expect(revalidatePath).not.toHaveBeenCalled()
  })
})
