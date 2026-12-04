import { randomUUID } from "node:crypto"
import { notFound } from "next/navigation"
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest"

import { changeStatus } from "@/features/orders/services/order.service"
import { prisma } from "@/lib/db/prisma"
import { AppError } from "@/lib/errors/app-error"
import type { OrderStatus } from "@/lib/generated/prisma"

// Realna baza (Prisma → DATABASE_URL), zamówienia tworzone wprost przez Prismę.
const USER_EMAIL = "order-change-status@desk-gear.test"
const ORDER_PREFIX = "TEST-OCS-"
const PRODUCT_SLUG = "order-change-status-product"
const ATTRS = { categoryType: "keyboard", layout: "TKL", switch: "Brown", color: "Czarny" }

// Siedem przejść z R1; każde dostaje własne zamówienie w statusie źródłowym.
const ALLOWED_PAIRS: Array<[OrderStatus, OrderStatus]> = [
  ["PENDING", "PAID"],
  ["PENDING", "CANCELLED"],
  ["PAID", "PROCESSING"],
  ["PAID", "CANCELLED"],
  ["PROCESSING", "SHIPPED"],
  ["PROCESSING", "CANCELLED"],
  ["SHIPPED", "DELIVERED"],
]

let userId: string
let sequence = 0
const variantIds = { a: "", b: "" }

async function purgeTestData() {
  await prisma.order.deleteMany({ where: { orderNumber: { startsWith: ORDER_PREFIX } } })
  await prisma.user.deleteMany({ where: { email: USER_EMAIL } })
  await prisma.product.deleteMany({ where: { slug: PRODUCT_SLUG } })
}

async function createOrder(status: OrderStatus) {
  sequence += 1
  return prisma.order.create({
    data: {
      orderNumber: `${ORDER_PREFIX}${sequence}`,
      email: USER_EMAIL,
      status,
      subtotal: "100.00",
      shipping: "10.00",
      total: "110.00",
      shippingMethod: "courier",
      shippingAddress: {},
    },
  })
}

// Zamówienie z pozycjami: dwie pozycje tego samego wariantu A (2 + 3 szt.) i jedna wariantu B (4 szt.).
async function createOrderWithItems(status: OrderStatus) {
  const order = await createOrder(status)
  const item = (variantId: string, quantity: number) => ({
    orderId: order.id,
    variantId,
    quantity,
    unitPrice: "10.00",
    productNameSnapshot: "Produkt testowy",
    variantAttributesSnapshot: ATTRS,
  })
  await prisma.orderItem.createMany({
    data: [item(variantIds.a, 2), item(variantIds.a, 3), item(variantIds.b, 4)],
  })
  return order
}

const INITIAL_STOCK = { a: 100, b: 200 }

async function resetStock() {
  await prisma.productVariant.update({
    where: { id: variantIds.a },
    data: { stockQuantity: INITIAL_STOCK.a },
  })
  await prisma.productVariant.update({
    where: { id: variantIds.b },
    data: { stockQuantity: INITIAL_STOCK.b },
  })
}

async function stock() {
  const a = await prisma.productVariant.findUniqueOrThrow({ where: { id: variantIds.a } })
  const b = await prisma.productVariant.findUniqueOrThrow({ where: { id: variantIds.b } })
  return { a: a.stockQuantity, b: b.stockQuantity }
}

async function history(orderId: string) {
  return prisma.orderStatusChange.findMany({ where: { orderId } })
}

beforeAll(async () => {
  await purgeTestData()
  const user = await prisma.user.create({
    data: { email: USER_EMAIL, passwordHash: "test-not-a-real-hash" },
  })
  userId = user.id
  const category = await prisma.category.findFirstOrThrow()
  const product = await prisma.product.create({
    data: {
      slug: PRODUCT_SLUG,
      name: "Produkt testowy",
      description: "Opis.",
      categoryId: category.id,
      variants: {
        create: [
          { sku: "OCS-A", attributes: ATTRS, priceGross: "10", stockQuantity: INITIAL_STOCK.a },
          { sku: "OCS-B", attributes: ATTRS, priceGross: "10", stockQuantity: INITIAL_STOCK.b },
        ],
      },
    },
    include: { variants: true },
  })
  variantIds.a = product.variants.find((v) => v.sku === "OCS-A")!.id
  variantIds.b = product.variants.find((v) => v.sku === "OCS-B")!.id
})

beforeEach(resetStock)

afterAll(async () => {
  await purgeTestData()
  await prisma.$disconnect()
})

describe("changeStatus", () => {
  it("wykonuje każde dozwolone przejście bez transakcji z zewnątrz: zapisuje status, zwraca go i dopisuje jeden systemowy wiersz historii", async () => {
    for (const [from, to] of ALLOWED_PAIRS) {
      const order = await createOrder(from)

      const result = await changeStatus(order.id, to)

      expect(result).toEqual({ status: to })
      const stored = await prisma.order.findUniqueOrThrow({ where: { id: order.id } })
      expect(stored.status).toBe(to)
      const rows = await history(order.id)
      expect(rows).toHaveLength(1)
      expect(rows[0]).toMatchObject({
        orderId: order.id,
        fromStatus: from,
        toStatus: to,
        changedById: null,
        reason: null,
      })
    }
  })

  it("zapisuje podane changedById i reason, bez sprawdzania roli", async () => {
    const order = await createOrder("PAID")

    await changeStatus(order.id, "PROCESSING", {
      changedById: userId,
      reason: "Przyjęte do realizacji",
    })

    const rows = await history(order.id)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({
      fromStatus: "PAID",
      toStatus: "PROCESSING",
      changedById: userId,
      reason: "Przyjęte do realizacji",
    })
  })

  it("w transakcji z zewnątrz wycofuje zmianę razem z nią, a bez wycofania zatwierdza ją razem z transakcją", async () => {
    const order = await createOrder("PENDING")

    await expect(
      prisma.$transaction(async (tx) => {
        const result = await changeStatus(order.id, "PAID", { tx })
        expect(result).toEqual({ status: "PAID" })
        throw new Error("rollback")
      }),
    ).rejects.toThrow("rollback")

    expect((await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe(
      "PENDING",
    )
    expect(await history(order.id)).toHaveLength(0)

    await prisma.$transaction((tx) => changeStatus(order.id, "PAID", { tx }))

    expect((await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("PAID")
    expect(await history(order.id)).toHaveLength(1)
  })

  it("odrzuca przejście spoza R1 błędem ORDER_INVALID_STATUS_TRANSITION z from i to, bez zmiany zamówienia i historii", async () => {
    // Ten sam status, wyjście ze statusu końcowego, SHIPPED -> CANCELLED (D1) i przeskok statusu.
    const rejectedPairs: Array<[OrderStatus, OrderStatus]> = [
      ["PAID", "PAID"],
      ["DELIVERED", "PENDING"],
      ["CANCELLED", "PAID"],
      ["SHIPPED", "CANCELLED"],
      ["PENDING", "SHIPPED"],
    ]

    for (const [from, to] of rejectedPairs) {
      const order = await createOrder(from)

      const error = await changeStatus(order.id, to, { changedById: userId }).catch(
        (caught: unknown) => caught,
      )

      expect(error).toBeInstanceOf(AppError)
      expect(error).toMatchObject({
        code: "ORDER_INVALID_STATUS_TRANSITION",
        params: { from, to },
      })
      const stored = await prisma.order.findUniqueOrThrow({ where: { id: order.id } })
      expect(stored.status).toBe(from)
      expect(await history(order.id)).toHaveLength(0)
    }
  })

  it("dla id nieistniejącego zamówienia kończy się notFound() z next/navigation, nie AppError, i nie zapisuje historii", async () => {
    const missingId = randomUUID()
    // Błąd, który rzuca notFound() w tej wersji Next.js.
    const expected = (() => {
      try {
        notFound()
      } catch (caught) {
        return caught
      }
    })() as Error & { digest: string }

    const error = await changeStatus(missingId, "PAID", { changedById: userId }).catch(
      (caught: unknown) => caught,
    )

    expect(error).not.toBeInstanceOf(AppError)
    expect(error).toMatchObject({ digest: expected.digest })
    expect(await history(missingId)).toHaveLength(0)
  })

  it("anulowanie z PENDING, PAID i PROCESSING zwiększa stock każdego wariantu o ilości wszystkich pozycji, także gdy dwie pozycje mają ten sam wariant", async () => {
    // Każde anulowanie zwraca A: 2 + 3 = 5 i B: 4.
    let returned = 0
    for (const from of ["PENDING", "PAID", "PROCESSING"] as const) {
      const order = await createOrderWithItems(from)

      await changeStatus(order.id, "CANCELLED")
      returned += 1

      expect(await stock()).toEqual({
        a: INITIAL_STOCK.a + 5 * returned,
        b: INITIAL_STOCK.b + 4 * returned,
      })
    }
  })

  it("przejście na status inny niż CANCELLED nie zmienia stocku żadnego wariantu", async () => {
    const pairs: Array<[OrderStatus, OrderStatus]> = [
      ["PENDING", "PAID"],
      ["PAID", "PROCESSING"],
      ["PROCESSING", "SHIPPED"],
      ["SHIPPED", "DELIVERED"],
    ]
    for (const [from, to] of pairs) {
      const order = await createOrderWithItems(from)

      await changeStatus(order.id, to)

      expect(await stock()).toEqual(INITIAL_STOCK)
    }
  })

  it("anulowanie w transakcji z zewnątrz, która potem rzuca, wycofuje stock razem ze statusem i historią", async () => {
    const order = await createOrderWithItems("PAID")

    await expect(
      prisma.$transaction(async (tx) => {
        await changeStatus(order.id, "CANCELLED", { tx })
        throw new Error("rollback")
      }),
    ).rejects.toThrow("rollback")

    expect(await stock()).toEqual(INITIAL_STOCK)
    expect((await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("PAID")
    expect(await history(order.id)).toHaveLength(0)
  })
})
