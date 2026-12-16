import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest"

import { changeStatus } from "@/features/orders/services/order.service"
import { prisma } from "@/lib/db/prisma"
import type { OrderStatus } from "@/lib/generated/prisma"

// Realna baza (Prisma → DATABASE_URL): sekwencja `invoice_number_seq`, tabela `invoice` z unikalnymi
// `order_id` i `number` oraz transakcja zmiany statusu. Zamówienia tworzone wprost przez Prismę.
const ORDER_EMAIL = "invoice-issue@desk-gear.test"
const ORDER_PREFIX = "TEST-INV-"
const INVOICE_NUMBER_PATTERN = /^FV\/\d{4}\/\d{4,}$/

let sequence = 0

async function purgeTestData() {
  // Faktury znikają razem z zamówieniem (onDelete Cascade).
  await prisma.order.deleteMany({ where: { orderNumber: { startsWith: ORDER_PREFIX } } })
}

async function createOrder(invoiceRequired: boolean, status: OrderStatus = "PENDING") {
  sequence += 1
  return prisma.order.create({
    data: {
      orderNumber: `${ORDER_PREFIX}${Date.now()}-${sequence}`,
      email: ORDER_EMAIL,
      status,
      subtotal: "100.00",
      shipping: "0.00",
      total: "100.00",
      shippingMethod: "COURIER",
      shippingAddress: {},
      invoiceRequired,
      ...(invoiceRequired
        ? {
            vatId: "5260250995",
            billingAddress: {
              fullName: "Firma Testowa sp. z o.o.",
              line1: "ul. Fakturowa 1",
              city: "Warszawa",
              postalCode: "00-001",
              country: "Polska",
            },
          }
        : {}),
    },
  })
}

async function invoiceOf(orderId: string) {
  return prisma.invoice.findUnique({ where: { orderId } })
}

beforeAll(purgeTestData)

afterEach(() => {
  vi.useRealTimers()
})

afterAll(async () => {
  await purgeTestData()
  await prisma.$disconnect()
})

describe("changeStatus na PAID: faktura", () => {
  it("zamówienie z fakturą dostaje rekord z numerem z sekwencji, chwilą wystawienia i dniem sprzedaży w Europe/Warsaw; zamówienie bez faktury nie dostaje rekordu", async () => {
    // 31 grudnia 23:30 UTC to już 1 stycznia 2027 w Europe/Warsaw.
    const paidAt = new Date("2026-12-31T23:30:00Z")
    vi.setSystemTime(paidAt)
    const withInvoice = await createOrder(true)
    const withoutInvoice = await createOrder(false)

    await changeStatus(withInvoice.id, "PAID")
    await changeStatus(withoutInvoice.id, "PAID")

    const invoice = await invoiceOf(withInvoice.id)
    expect(invoice).not.toBeNull()
    expect(invoice!.number).toMatch(/^FV\/2027\/\d{4,}$/)
    expect(invoice!.issuedAt).toEqual(paidAt)
    expect(invoice!.saleDate).toEqual(new Date("2027-01-01T00:00:00Z"))
    expect(await invoiceOf(withoutInvoice.id)).toBeNull()
  })

  it("gdy rekordu faktury nie da się zapisać, rzuca błąd, a zamówienie zostaje PENDING bez wiersza historii", async () => {
    const order = await createOrder(true)
    // Istniejąca faktura tego zamówienia: drugi rekord łamie unikalne `order_id`.
    await prisma.invoice.create({
      data: {
        orderId: order.id,
        number: `${ORDER_PREFIX}FV-${Date.now()}`,
        saleDate: new Date("2026-12-16T00:00:00Z"),
      },
    })

    await expect(changeStatus(order.id, "PAID")).rejects.toThrow()

    expect((await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe(
      "PENDING",
    )
    expect(await prisma.orderStatusChange.findMany({ where: { orderId: order.id } })).toHaveLength(
      0,
    )
  })

  it("równoległe zmiany na PAID kilku zamówień z fakturą dają rekordy o różnych numerach", async () => {
    const orders = await Promise.all(Array.from({ length: 5 }, () => createOrder(true)))

    await Promise.all(orders.map((order) => changeStatus(order.id, "PAID")))

    const invoices = await prisma.invoice.findMany({
      where: { orderId: { in: orders.map((order) => order.id) } },
    })
    expect(invoices).toHaveLength(orders.length)
    for (const invoice of invoices) expect(invoice.number).toMatch(INVOICE_NUMBER_PATTERN)
    expect(new Set(invoices.map((invoice) => invoice.number)).size).toBe(orders.length)
  })
})
