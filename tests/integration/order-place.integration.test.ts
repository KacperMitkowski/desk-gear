import { randomUUID } from "node:crypto"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import {
  findOrderById,
  findOrderByNumber,
  findOrderForAdmin,
} from "@/features/orders/repositories/order.repository"
import { placeOrder } from "@/features/orders/services/order.service"
import type { PlaceOrderInput } from "@/features/orders/types"
import { prisma } from "@/lib/db/prisma"
import { AppError } from "@/lib/errors/app-error"
import { toMoney } from "@/lib/money/types"

// Realna baza (Prisma → DATABASE_URL), koszyki i produkty tworzone wprost przez Prismę.
const USER_EMAIL = "order-place-user@desk-gear.test"
const GUEST_EMAIL = "order-place-guest@desk-gear.test"
const EMPTY_EMAIL = "order-place-empty@desk-gear.test"
const UNAVAILABLE_EMAIL = "order-place-unavailable@desk-gear.test"
const DOUBLE_EMAIL = "order-place-double@desk-gear.test"
const LOCALE_EMAIL = "order-place-locale@desk-gear.test"
const PRODUCT_SLUG = "order-place-product"
// Produkty do odmów: stałe id wariantów, żeby kolejność rosnąca po id była znana z góry (PAD < MOUSE).
const PAD_SLUG = "order-place-pad"
const MOUSE_SLUG = "order-place-retired-mouse"
const PAD_VARIANT_ID = "00000000-0000-4000-8000-000000000461"
const MOUSE_VARIANT_ID = "00000000-0000-4000-8000-000000000462"
const TEST_SLUGS = [PRODUCT_SLUG, PAD_SLUG, MOUSE_SLUG]
const SEED_ORDER_NUMBER = "ORD-T2-0001"
const ATTRS_A = { categoryType: "keyboard", layout: "TKL", switch: "Brown", color: "Czarny" }
const ATTRS_B = { categoryType: "keyboard", layout: "60%", switch: "Red", color: "Biały" }

const ADDRESS = {
  fullName: "Jan Kowalski",
  line1: "ul. Testowa 1",
  line2: "m. 2",
  city: "Warszawa",
  postalCode: "00-001",
  country: "PL",
}
const BILLING = {
  fullName: "Firma Sp. z o.o.",
  line1: "ul. Firmowa 5",
  city: "Kraków",
  postalCode: "30-001",
  country: "PL",
}

function input(email: string): PlaceOrderInput {
  return {
    email,
    shippingMethod: "courier",
    shippingCost: toMoney("12.34"),
    shippingAddress: ADDRESS,
    billingAddress: BILLING,
    invoiceRequired: true,
    vatId: "1234567890",
    locale: "pl",
  }
}

let userId: string
const variantIds = { a: "", b: "" }

async function purgeTestData() {
  await prisma.order.deleteMany({
    where: {
      OR: [
        {
          email: {
            in: [
              USER_EMAIL,
              GUEST_EMAIL,
              EMPTY_EMAIL,
              UNAVAILABLE_EMAIL,
              DOUBLE_EMAIL,
              LOCALE_EMAIL,
            ],
          },
        },
        { orderNumber: SEED_ORDER_NUMBER },
      ],
    },
  })
  await prisma.cart.deleteMany({
    where: { items: { some: { variant: { product: { slug: { in: TEST_SLUGS } } } } } },
  })
  await prisma.user.deleteMany({ where: { email: USER_EMAIL } })
  await prisma.product.deleteMany({ where: { slug: { in: TEST_SLUGS } } })
}

async function unavailableStock() {
  const pad = await prisma.productVariant.findUniqueOrThrow({ where: { id: PAD_VARIANT_ID } })
  const mouse = await prisma.productVariant.findUniqueOrThrow({ where: { id: MOUSE_VARIANT_ID } })
  return { pad: pad.stockQuantity, mouse: mouse.stockQuantity }
}

async function createGuestCart(items: Array<{ variantId: string; quantity: number }>) {
  const guestToken = randomUUID()
  const cart = await prisma.cart.create({ data: { guestToken, items: { create: items } } })
  return { cartId: cart.id, ctx: { kind: "guest" as const, guestToken } }
}

async function stock() {
  const a = await prisma.productVariant.findUniqueOrThrow({ where: { id: variantIds.a } })
  const b = await prisma.productVariant.findUniqueOrThrow({ where: { id: variantIds.b } })
  return { a: a.stockQuantity, b: b.stockQuantity }
}

// Liczba z końca numeru `DG-<rok>-<n>`.
function sequenceOf(orderNumber: string): number {
  return Number(orderNumber.split("-")[2])
}

beforeAll(async () => {
  await purgeTestData()
  const user = await prisma.user.create({
    data: { email: USER_EMAIL, passwordHash: "test-not-a-real-hash" },
  })
  userId = user.id
  const category = await prisma.category.findFirstOrThrow()
  // Ceny ułamkowe: 3 x 19.99 + 3 x 0.10 = 60.27 (na floatach 59.97 + 0.3 to 60.269999...).
  const product = await prisma.product.create({
    data: {
      slug: PRODUCT_SLUG,
      name: "Klawiatura testowa",
      description: "Opis.",
      categoryId: category.id,
      variants: {
        create: [
          { sku: "OP-A", attributes: ATTRS_A, priceGross: "19.99", stockQuantity: 10 },
          { sku: "OP-B", attributes: ATTRS_B, priceGross: "0.10", stockQuantity: 10 },
        ],
      },
    },
    include: { variants: true },
  })
  variantIds.a = product.variants.find((v) => v.sku === "OP-A")!.id
  variantIds.b = product.variants.find((v) => v.sku === "OP-B")!.id
  await prisma.product.create({
    data: {
      slug: PAD_SLUG,
      name: "Podkładka testowa",
      description: "Opis.",
      categoryId: category.id,
      variants: {
        create: [
          {
            id: PAD_VARIANT_ID,
            sku: "OP-PAD",
            attributes: ATTRS_A,
            priceGross: "5.00",
            stockQuantity: 1,
          },
        ],
      },
    },
  })
  await prisma.product.create({
    data: {
      slug: MOUSE_SLUG,
      name: "Mysz wycofana",
      description: "Opis.",
      categoryId: category.id,
      isActive: false,
      variants: {
        create: [
          {
            id: MOUSE_VARIANT_ID,
            sku: "OP-MOUSE",
            attributes: ATTRS_B,
            priceGross: "7.00",
            stockQuantity: 10,
          },
        ],
      },
    },
  })
})

afterAll(async () => {
  await purgeTestData()
  await prisma.$disconnect()
})

describe("placeOrder", () => {
  it("z koszyka zalogowanego tworzy zamówienie PENDING z numerem, snapshotami i sumami, zmniejsza stan i usuwa koszyk", async () => {
    const cart = await prisma.cart.create({
      data: {
        userId,
        items: {
          create: [
            { variantId: variantIds.a, quantity: 3 },
            { variantId: variantIds.b, quantity: 3 },
          ],
        },
      },
    })

    const result = await placeOrder({ kind: "user", userId }, input(USER_EMAIL))

    expect(result.orderNumber).toMatch(/^DG-\d{4}-\d{4,}$/)
    const order = await prisma.order.findUniqueOrThrow({
      where: { id: result.orderId },
      include: { items: true, statusChanges: true },
    })
    expect(order.orderNumber).toBe(result.orderNumber)
    expect(order).toMatchObject({
      userId,
      email: USER_EMAIL,
      status: "PENDING",
      shippingMethod: "courier",
      shippingAddress: ADDRESS,
      billingAddress: BILLING,
      invoiceRequired: true,
      vatId: "1234567890",
    })
    expect(order.subtotal.toFixed(2)).toBe("60.27")
    expect(order.shipping.toFixed(2)).toBe("12.34")
    expect(order.total.toFixed(2)).toBe("72.61")

    expect(order.items).toHaveLength(2)
    const itemA = order.items.find((i) => i.variantId === variantIds.a)!
    const itemB = order.items.find((i) => i.variantId === variantIds.b)!
    expect(itemA).toMatchObject({
      quantity: 3,
      productNameSnapshot: "Klawiatura testowa",
      variantAttributesSnapshot: ATTRS_A,
    })
    expect(itemA.unitPrice.toFixed(2)).toBe("19.99")
    expect(itemB).toMatchObject({
      quantity: 3,
      productNameSnapshot: "Klawiatura testowa",
      variantAttributesSnapshot: ATTRS_B,
    })
    expect(itemB.unitPrice.toFixed(2)).toBe("0.10")

    expect(order.statusChanges).toHaveLength(1)
    expect(order.statusChanges[0]).toMatchObject({
      toStatus: "PENDING",
      fromStatus: null,
      changedById: null,
    })

    expect(await stock()).toEqual({ a: 7, b: 7 })
    expect(await prisma.cart.findUnique({ where: { id: cart.id } })).toBeNull()
    expect(await prisma.cartItem.count({ where: { cartId: cart.id } })).toBe(0)
  })

  it("z koszyka gościa tworzy zamówienie bez użytkownika, nadaje kolejny numer i nie rusza numeru ORD-", async () => {
    await prisma.order.create({
      data: {
        orderNumber: SEED_ORDER_NUMBER,
        email: GUEST_EMAIL,
        status: "DELIVERED",
        subtotal: "10.00",
        shipping: "0.00",
        total: "10.00",
        shippingMethod: "courier",
        shippingAddress: {},
      },
    })
    const placeAsGuest = async () => {
      const guestToken = randomUUID()
      await prisma.cart.create({
        data: { guestToken, items: { create: [{ variantId: variantIds.a, quantity: 1 }] } },
      })
      return placeOrder({ kind: "guest", guestToken }, input(GUEST_EMAIL))
    }

    const first = await placeAsGuest()
    const second = await placeAsGuest()

    expect(sequenceOf(second.orderNumber)).toBe(sequenceOf(first.orderNumber) + 1)
    const order = await prisma.order.findUniqueOrThrow({ where: { id: first.orderId } })
    expect(order.userId).toBeNull()
    expect(order.status).toBe("PENDING")
    const seeded = await prisma.order.findUniqueOrThrow({
      where: { orderNumber: SEED_ORDER_NUMBER },
    })
    expect(seeded.orderNumber).toBe("ORD-T2-0001")
  })

  it.each([
    ["brak koszyka zalogowanego", async () => ({ kind: "user" as const, userId })],
    ["gość bez tokena", async () => ({ kind: "guest" as const, guestToken: null })],
    [
      "pusty koszyk",
      async () => {
        await prisma.cart.create({ data: { userId } })
        return { kind: "user" as const, userId }
      },
    ],
  ])("%s: rzuca CART_EMPTY i nic nie zapisuje", async (_name, makeCtx) => {
    const ctx = await makeCtx()
    const stockBefore = await stock()

    const error = await placeOrder(ctx, input(EMPTY_EMAIL)).catch((e: unknown) => e)

    expect(error).toBeInstanceOf(AppError)
    expect(error).toMatchObject({ code: "CART_EMPTY", params: {} })
    expect(await prisma.order.count({ where: { email: EMPTY_EMAIL } })).toBe(0)
    expect(await stock()).toEqual(stockBefore)
    await prisma.cart.deleteMany({ where: { userId } })
  })

  it.each([
    [
      "za mało na stanie",
      [{ variantId: PAD_VARIANT_ID, quantity: 2 }],
      { productName: "Podkładka testowa", available: 1, requested: 2 },
    ],
    [
      "nieaktywny produkt za pozycją, która by przeszła",
      [
        { variantId: PAD_VARIANT_ID, quantity: 1 },
        { variantId: MOUSE_VARIANT_ID, quantity: 1 },
      ],
      { productName: "Mysz wycofana", available: 0, requested: 1 },
    ],
    [
      "dwie niedostępne pozycje: nazwana ta o niższym id wariantu",
      [
        { variantId: MOUSE_VARIANT_ID, quantity: 1 },
        { variantId: PAD_VARIANT_ID, quantity: 2 },
      ],
      { productName: "Podkładka testowa", available: 1, requested: 2 },
    ],
  ])(
    "%s: rzuca ORDER_ITEM_UNAVAILABLE i zostawia stan, koszyk i zamówienia bez zmian",
    async (_name, items, params) => {
      const { cartId, ctx } = await createGuestCart(items)

      const error = await placeOrder(ctx, input(UNAVAILABLE_EMAIL)).catch((e: unknown) => e)

      expect(error).toBeInstanceOf(AppError)
      expect(error).toMatchObject({ code: "ORDER_ITEM_UNAVAILABLE", params })
      expect(await unavailableStock()).toEqual({ pad: 1, mouse: 10 })
      const cartItems = await prisma.cartItem.findMany({
        where: { cartId },
        select: { variantId: true, quantity: true },
      })
      expect(cartItems).toEqual(expect.arrayContaining(items))
      expect(cartItems).toHaveLength(items.length)
      expect(await prisma.order.count({ where: { email: UNAVAILABLE_EMAIL } })).toBe(0)
      await prisma.cart.delete({ where: { id: cartId } })
    },
  )

  it("dwa równoległe zamówienia z różnych koszyków o ostatnią sztukę: jedno przechodzi, drugie dostaje ORDER_ITEM_UNAVAILABLE", async () => {
    await prisma.productVariant.update({
      where: { id: PAD_VARIANT_ID },
      data: { stockQuantity: 1 },
    })
    const first = await createGuestCart([{ variantId: PAD_VARIANT_ID, quantity: 1 }])
    const second = await createGuestCart([{ variantId: PAD_VARIANT_ID, quantity: 1 }])

    const results = await Promise.allSettled([
      placeOrder(first.ctx, input(UNAVAILABLE_EMAIL)),
      placeOrder(second.ctx, input(UNAVAILABLE_EMAIL)),
    ])

    const fulfilled = results.filter((r) => r.status === "fulfilled")
    const rejected = results.filter((r) => r.status === "rejected")
    expect(fulfilled).toHaveLength(1)
    expect(rejected).toHaveLength(1)
    expect(rejected[0]!.reason).toBeInstanceOf(AppError)
    expect(rejected[0]!.reason).toMatchObject({
      code: "ORDER_ITEM_UNAVAILABLE",
      params: { productName: "Podkładka testowa", available: 0, requested: 1 },
    })
    expect((await unavailableStock()).pad).toBe(0)
  })

  it("dwa równoległe zamówienia z tego samego koszyka: jedno przechodzi, drugie czeka i dostaje CART_EMPTY", async () => {
    const { cartId, ctx } = await createGuestCart([{ variantId: variantIds.b, quantity: 2 }])
    const stockBefore = (await stock()).b

    const results = await Promise.allSettled([
      placeOrder(ctx, input(DOUBLE_EMAIL)),
      placeOrder(ctx, input(DOUBLE_EMAIL)),
    ])

    const fulfilled = results.filter((r) => r.status === "fulfilled")
    const rejected = results.filter((r) => r.status === "rejected")
    expect(fulfilled).toHaveLength(1)
    expect(rejected).toHaveLength(1)
    expect(rejected[0]!.reason).toBeInstanceOf(AppError)
    expect(rejected[0]!.reason).toMatchObject({ code: "CART_EMPTY", params: {} })
    const orders = await prisma.order.findMany({
      where: { email: DOUBLE_EMAIL },
      include: { items: { select: { variantId: true, quantity: true } } },
    })
    expect(orders).toHaveLength(1)
    expect(orders[0]!.id).toBe(fulfilled[0]!.value.orderId)
    expect(orders[0]!.items).toEqual([{ variantId: variantIds.b, quantity: 2 }])
    expect((await stock()).b).toBe(stockBefore - 2)
    expect(await prisma.cart.findUnique({ where: { id: cartId } })).toBeNull()
  })
})

describe("język zamówienia", () => {
  function orderRow(orderNumber: string) {
    return {
      orderNumber,
      email: LOCALE_EMAIL,
      subtotal: "10.00",
      shipping: "0.00",
      total: "10.00",
      shippingMethod: "courier",
      shippingAddress: ADDRESS,
    }
  }

  it("placeOrder zapisuje w zamówieniu język z wejścia, w „en” i w „pl”", async () => {
    const english = await createGuestCart([{ variantId: variantIds.a, quantity: 1 }])
    const polish = await createGuestCart([{ variantId: variantIds.a, quantity: 1 }])

    const enResult = await placeOrder(english.ctx, { ...input(LOCALE_EMAIL), locale: "en" })
    const plResult = await placeOrder(polish.ctx, { ...input(LOCALE_EMAIL), locale: "pl" })

    expect((await findOrderById(enResult.orderId))?.locale).toBe("en")
    expect((await findOrderById(plResult.orderId))?.locale).toBe("pl")
  })

  it("zapis bez języka dostaje z bazy „pl”, zapisany „en” wraca z każdego odczytu, a inną wartość baza odrzuca", async () => {
    const withoutLocale = await prisma.order.create({ data: orderRow("ORD-T1-LOCALE-1") })
    const english = await prisma.order.create({
      data: { ...orderRow("ORD-T1-LOCALE-2"), locale: "en" },
    })

    // Surowy INSERT bez kolumny, jak ze starej wersji aplikacji: wartość domyślną nadaje baza, nie klient Prisma.
    await prisma.$executeRaw`
      INSERT INTO "order" (id, order_number, email, subtotal, shipping, total, shipping_method, shipping_address, updated_at)
      VALUES (${randomUUID()}::uuid, 'ORD-T1-LOCALE-3', ${LOCALE_EMAIL}, 10, 0, 10, 'courier', '{}'::jsonb, now())`

    expect((await findOrderByNumber(withoutLocale.orderNumber))?.locale).toBe("pl")
    expect((await findOrderByNumber("ORD-T1-LOCALE-3"))?.locale).toBe("pl")
    expect((await findOrderByNumber(english.orderNumber))?.locale).toBe("en")
    expect((await findOrderById(english.id))?.locale).toBe("en")
    expect((await findOrderForAdmin(english.orderNumber))?.locale).toBe("en")

    await expect(
      prisma.order.create({ data: { ...orderRow("ORD-T1-LOCALE-4"), locale: "de" } }),
    ).rejects.toThrow(/order_locale_check/)
  })
})
