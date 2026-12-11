import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

// Realna baza (Prisma → DATABASE_URL), bez mockowania Prismy. Testy sesji Stripe działają na env
// bez STRIPE_SECRET_KEY (R6): klucz z .env.local jest usuwany, zanim env.ts się załaduje.
vi.hoisted(() => {
  delete process.env.STRIPE_SECRET_KEY
  delete process.env.STRIPE_WEBHOOK_SECRET
})

const session = vi.hoisted(() => ({ userId: null as string | null }))
vi.mock("@/lib/auth/auth", () => ({
  auth: vi.fn(async () => (session.userId ? { user: { id: session.userId } } : null)),
  signIn: vi.fn(),
  signOut: vi.fn(),
}))

const cookieJar = vi.hoisted(() => ({ guestToken: undefined as string | undefined }))
const cookieSet = vi.hoisted(() => vi.fn())
const cookieDelete = vi.hoisted(() => vi.fn())
vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    get: (name: string) =>
      name === "__dg_guest_cart" && cookieJar.guestToken !== undefined
        ? { name, value: cookieJar.guestToken }
        : undefined,
    set: (name: string, value: string, options: unknown) => cookieSet(name, value, options),
    delete: (arg: unknown) => cookieDelete(arg),
  })),
}))

const revalidatePath = vi.hoisted(() => vi.fn())
vi.mock("next/cache", () => ({ revalidatePath }))
vi.mock("next/server", () => ({ after: vi.fn() }))

const captureException = vi.hoisted(() => vi.fn())
vi.mock("@sentry/nextjs", () => ({ captureException, flush: vi.fn(async () => true) }))

import { placeOrderAction } from "@/features/orders/actions/place-order.action"
import { prisma } from "@/lib/db/prisma"

const ORDER_EMAIL = "checkout-session-order@desk-gear.test"
const PRODUCT_SLUG = "checkout-session-product"
const GUEST_TOKEN = "checkout-session-guest"
const ATTRS = { categoryType: "keyboard", layout: "TKL", switch: "Brown", color: "Czarny" }

const VALID_INPUT = {
  email: ORDER_EMAIL,
  shippingAddress: {
    fullName: "Jan Kowalski",
    line1: "ul. Testowa 1",
    city: "Warszawa",
    postalCode: "00-001",
  },
}

let variantId = ""

async function purgeTestData() {
  await prisma.order.deleteMany({ where: { email: ORDER_EMAIL } })
  await prisma.cart.deleteMany({
    where: {
      OR: [
        { guestToken: GUEST_TOKEN },
        { items: { some: { variant: { product: { slug: PRODUCT_SLUG } } } } },
      ],
    },
  })
  await prisma.product.deleteMany({ where: { slug: PRODUCT_SLUG } })
}

beforeAll(async () => {
  await purgeTestData()
  const category = await prisma.category.findFirstOrThrow()
  const product = await prisma.product.create({
    data: {
      slug: PRODUCT_SLUG,
      name: "Klawiatura sesja",
      description: "Opis.",
      categoryId: category.id,
      variants: {
        create: [{ sku: "CHS-A", attributes: ATTRS, priceGross: "19.99", stockQuantity: 10 }],
      },
    },
    include: { variants: true },
  })
  variantId = product.variants[0]!.id
})

beforeEach(async () => {
  session.userId = null
  cookieJar.guestToken = undefined
  cookieSet.mockClear()
  cookieDelete.mockClear()
  revalidatePath.mockClear()
  captureException.mockClear()
  await prisma.order.deleteMany({ where: { email: ORDER_EMAIL } })
  await prisma.cart.deleteMany({ where: { guestToken: GUEST_TOKEN } })
  await prisma.productVariant.update({ where: { id: variantId }, data: { stockQuantity: 10 } })
})

afterAll(async () => {
  await purgeTestData()
  await prisma.$disconnect()
})

describe("placeOrderAction without STRIPE_SECRET_KEY", () => {
  it("returns a server error with a traceId reported to Sentry, creates no order and leaves the cart and stock as they were", async () => {
    const cart = await prisma.cart.create({
      data: { guestToken: GUEST_TOKEN, items: { create: [{ variantId, quantity: 2 }] } },
    })
    cookieJar.guestToken = GUEST_TOKEN
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {})

    const result = await placeOrderAction(VALID_INPUT)

    errorSpy.mockRestore()
    expect(result).toEqual({
      status: "error",
      error: { type: "server", message: "errors.unexpected", traceId: expect.any(String) },
    })
    expect(captureException).toHaveBeenCalledTimes(1)
    expect(await prisma.order.count({ where: { email: ORDER_EMAIL } })).toBe(0)
    const items = await prisma.cartItem.findMany({ where: { cartId: cart.id } })
    expect(items).toHaveLength(1)
    expect(items[0]).toMatchObject({ variantId, quantity: 2 })
    const variant = await prisma.productVariant.findUniqueOrThrow({ where: { id: variantId } })
    expect(variant.stockQuantity).toBe(10)
    expect(cookieDelete).not.toHaveBeenCalled()
    expect(cookieSet).not.toHaveBeenCalled()
  })
})
