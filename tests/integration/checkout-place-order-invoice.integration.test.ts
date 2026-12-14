import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

// Realna baza (Prisma → DATABASE_URL), bez mockowania Prismy; Stripe odpowiada MSW (tests/mocks/handlers.ts)
// na parze kluczy z tego pliku. Sesja, cookies i revalidatePath są mockowane jak w checkout-place-order:
// next/headers i next/server nie działają w node-owym Vitest.
vi.hoisted(() => {
  process.env.STRIPE_SECRET_KEY = "sk_test_msw"
  process.env.STRIPE_WEBHOOK_SECRET = "whsec_msw"
})

vi.mock("@/lib/auth/auth", () => ({
  auth: vi.fn(async () => null),
  signIn: vi.fn(),
  signOut: vi.fn(),
}))

const cookieJar = vi.hoisted(() => ({ guestToken: undefined as string | undefined }))
vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    get: (name: string) =>
      name === "__dg_guest_cart" && cookieJar.guestToken !== undefined
        ? { name, value: cookieJar.guestToken }
        : undefined,
    set: vi.fn(),
    delete: vi.fn(),
  })),
}))

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }))
// after() działa tylko w żądaniu Next.js; tu nic nie uruchamia (mail potwierdzenia ma własny test).
vi.mock("next/server", () => ({ after: vi.fn() }))

import { placeOrderAction } from "@/features/orders/actions/place-order.action"
import { prisma } from "@/lib/db/prisma"

const ORDER_EMAIL = "checkout-invoice-order@desk-gear.test"
const PRODUCT_SLUG = "checkout-invoice-product"
const GUEST_TOKEN = "checkout-invoice-guest"
const ATTRS = { categoryType: "keyboard", layout: "TKL", switch: "Brown", color: "Czarny" }

const BASE_INPUT = {
  email: ORDER_EMAIL,
  shippingAddress: {
    fullName: "Jan Kowalski",
    line1: "ul. Testowa 1",
    line2: "m. 4",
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
      name: "Klawiatura faktura",
      description: "Opis.",
      categoryId: category.id,
      variants: {
        create: [{ sku: "CHK-INV-A", attributes: ATTRS, priceGross: "19.99", stockQuantity: 50 }],
      },
    },
    include: { variants: true },
  })
  variantId = product.variants[0]!.id
})

beforeEach(async () => {
  cookieJar.guestToken = GUEST_TOKEN
  await prisma.order.deleteMany({ where: { email: ORDER_EMAIL } })
  await prisma.cart.deleteMany({ where: { guestToken: GUEST_TOKEN } })
  await prisma.productVariant.update({ where: { id: variantId }, data: { stockQuantity: 50 } })
})

afterAll(async () => {
  await purgeTestData()
  await prisma.$disconnect()
})

async function placeWith(extra: Record<string, unknown>) {
  await prisma.cart.create({
    data: { guestToken: GUEST_TOKEN, items: { create: [{ variantId, quantity: 1 }] } },
  })
  const result = await placeOrderAction({ ...BASE_INPUT, ...extra })
  expect(result.status).toBe("success")
  const orders = await prisma.order.findMany({ where: { email: ORDER_EMAIL } })
  expect(orders).toHaveLength(1)
  return orders[0]!
}

describe("placeOrderAction: faktura", () => {
  it("zapisuje fakturę z NIP i adresem: kopią adresu dostawy przy „taki sam”, osobnym adresem bez niego; bez faktury zamówienie nie ma jej danych", async () => {
    const same = await placeWith({
      invoiceRequired: true,
      companyName: "  Acme Sp. z o.o. ",
      vatId: " PL 123-456-32-18 ",
      billingSameAsShipping: true,
    })
    expect(same).toMatchObject({
      invoiceRequired: true,
      vatId: "1234563218",
      billingAddress: {
        fullName: "Acme Sp. z o.o.",
        line1: "ul. Testowa 1",
        line2: "m. 4",
        city: "Warszawa",
        postalCode: "00-001",
        country: "Polska",
      },
      shippingAddress: { ...BASE_INPUT.shippingAddress, country: "Polska" },
    })

    await prisma.order.deleteMany({ where: { email: ORDER_EMAIL } })
    const own = await placeWith({
      invoiceRequired: true,
      companyName: "Acme Sp. z o.o.",
      vatId: "1234563218",
      billingSameAsShipping: false,
      billingAddress: { line1: "Długa 7", city: "Gdańsk", postalCode: "80001" },
    })
    expect(own).toMatchObject({
      invoiceRequired: true,
      vatId: "1234563218",
      billingAddress: {
        fullName: "Acme Sp. z o.o.",
        line1: "Długa 7",
        city: "Gdańsk",
        postalCode: "80-001",
        country: "Polska",
      },
    })

    await prisma.order.deleteMany({ where: { email: ORDER_EMAIL } })
    const none = await placeWith({
      invoiceRequired: false,
      companyName: "A",
      vatId: "zły",
      billingSameAsShipping: false,
      billingAddress: { line1: "", city: "", postalCode: "x" },
    })
    expect(none).toMatchObject({ invoiceRequired: false, vatId: null, billingAddress: null })
  })
})
