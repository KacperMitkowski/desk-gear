import { randomUUID } from "node:crypto"
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

// Realna baza (Prisma → DATABASE_URL). Sesja (auth) i revalidatePath są mockowane jak w cart-remove:
// next-auth i next/cache nie działają w node-owym Vitest.
type MockSession = { user: { id: string; role: "ADMIN" | "CUSTOMER" } } | null
const session = vi.hoisted(() => ({ value: null as MockSession }))
vi.mock("@/lib/auth/auth", () => ({
  auth: vi.fn(async () => session.value),
  signIn: vi.fn(),
  signOut: vi.fn(),
}))

const revalidatePath = vi.hoisted(() => vi.fn())
vi.mock("next/cache", () => ({ revalidatePath }))

// after() zbiera callbacki, a test uruchamia je sam: mail o statusie (granica do Resend, osobno przetestowana
// w order-status-email) idzie dopiero po odpowiedzi akcji.
const scheduled = vi.hoisted(() => ({ callbacks: [] as Array<() => unknown> }))
vi.mock("next/server", () => ({
  after: vi.fn((callback: () => unknown) => {
    scheduled.callbacks.push(callback)
  }),
}))

const sendOrderStatusEmail = vi.hoisted(() => vi.fn(async () => {}))
vi.mock("@/features/orders/services/order-status-email.service", () => ({ sendOrderStatusEmail }))

import { changeOrderStatusAction } from "@/features/admin/actions/change-order-status.action"
import { prisma } from "@/lib/db/prisma"
import type { OrderStatus } from "@/lib/generated/prisma"
import errors from "@/i18n/pl/common/errors.json"

const ADMIN_EMAIL = "admin-change-order-status-admin@desk-gear.test"
const CUSTOMER_EMAIL = "admin-change-order-status-customer@desk-gear.test"
const ORDER_PREFIX = "TEST-ACOS-"
const PRODUCT_SLUG = "admin-change-order-status-product"
const ATTRS = { categoryType: "keyboard", layout: "TKL", switch: "Brown", color: "Czarny" }

let adminId: string
let customerId: string
let sequence = 0
let variantId: string

async function purgeTestData() {
  await prisma.order.deleteMany({ where: { orderNumber: { startsWith: ORDER_PREFIX } } })
  await prisma.user.deleteMany({ where: { email: { in: [ADMIN_EMAIL, CUSTOMER_EMAIL] } } })
  await prisma.product.deleteMany({ where: { slug: PRODUCT_SLUG } })
}

// Zamówienie z jedną pozycją (3 szt. wariantu testowego).
async function createOrder(status: OrderStatus, { invoiceRequired = false } = {}) {
  sequence += 1
  return prisma.order.create({
    data: {
      orderNumber: `${ORDER_PREFIX}${sequence}`,
      email: CUSTOMER_EMAIL,
      status,
      invoiceRequired,
      subtotal: "30.00",
      shipping: "10.00",
      total: "40.00",
      shippingMethod: "courier",
      shippingAddress: {},
      items: {
        create: [
          {
            variantId,
            quantity: 3,
            unitPrice: "10.00",
            productNameSnapshot: "Produkt testowy",
            variantAttributesSnapshot: ATTRS,
          },
        ],
      },
    },
  })
}

async function stored(orderId: string) {
  const order = await prisma.order.findUniqueOrThrow({ where: { id: orderId } })
  const history = await prisma.orderStatusChange.findMany({ where: { orderId } })
  return { status: order.status, history }
}

async function stock() {
  return (await prisma.productVariant.findUniqueOrThrow({ where: { id: variantId } })).stockQuantity
}

beforeAll(async () => {
  await purgeTestData()
  const admin = await prisma.user.create({
    data: { email: ADMIN_EMAIL, passwordHash: "test-not-a-real-hash", role: "ADMIN" },
  })
  const customer = await prisma.user.create({
    data: { email: CUSTOMER_EMAIL, passwordHash: "test-not-a-real-hash" },
  })
  adminId = admin.id
  customerId = customer.id
  const category = await prisma.category.findFirstOrThrow()
  const product = await prisma.product.create({
    data: {
      slug: PRODUCT_SLUG,
      name: "Produkt testowy",
      description: "Opis.",
      categoryId: category.id,
      variants: {
        create: [{ sku: "ACOS-A", attributes: ATTRS, priceGross: "10", stockQuantity: 100 }],
      },
    },
    include: { variants: true },
  })
  variantId = product.variants[0]!.id
})

beforeEach(() => {
  session.value = { user: { id: adminId, role: "ADMIN" } }
  revalidatePath.mockClear()
})

afterAll(async () => {
  await purgeTestData()
  await prisma.$disconnect()
})

describe("changeOrderStatusAction", () => {
  it("zmiana przez admina zapisuje status i wiersz historii z adminem jako autorem, odświeża listę i szczegóły, a anulowanie zwraca stock o ilości pozycji", async () => {
    const order = await createOrder("PENDING")
    const stockBefore = await stock()

    const paid = await changeOrderStatusAction({ orderId: order.id, toStatus: "PAID" })

    expect(paid).toEqual({ status: "success", data: { status: "PAID" } })
    const afterPaid = await stored(order.id)
    expect(afterPaid.status).toBe("PAID")
    expect(afterPaid.history).toHaveLength(1)
    expect(afterPaid.history[0]).toMatchObject({
      fromStatus: "PENDING",
      toStatus: "PAID",
      changedById: adminId,
    })
    expect(revalidatePath).toHaveBeenCalledWith("/admin/orders")
    expect(revalidatePath).toHaveBeenCalledWith("/admin/orders/[number]", "page")
    expect(await stock()).toBe(stockBefore)

    const cancelled = await changeOrderStatusAction({ orderId: order.id, toStatus: "CANCELLED" })

    expect(cancelled).toEqual({ status: "success", data: { status: "CANCELLED" } })
    const afterCancel = await stored(order.id)
    expect(afterCancel.status).toBe("CANCELLED")
    expect(afterCancel.history).toHaveLength(2)
    expect(await stock()).toBe(stockBefore + 3)
  })

  it("ręczna zmiana na PAID zamówienia z fakturą zapisuje rekord faktury", async () => {
    const order = await createOrder("PENDING", { invoiceRequired: true })

    const paid = await changeOrderStatusAction({ orderId: order.id, toStatus: "PAID" })

    expect(paid).toEqual({ status: "success", data: { status: "PAID" } })
    const invoice = await prisma.invoice.findUnique({ where: { orderId: order.id } })
    expect(invoice?.number).toMatch(/^FV\/\d{4}\/\d{4,}$/)
  })

  it("bez sesji zwraca UNAUTHORIZED, a z rolą inną niż ADMIN FORBIDDEN, z tekstami z errors.json i bez zmiany statusu", async () => {
    const order = await createOrder("PENDING")
    const stockBefore = await stock()

    session.value = null
    const guest = await changeOrderStatusAction({ orderId: order.id, toStatus: "CANCELLED" })
    session.value = { user: { id: customerId, role: "CUSTOMER" } }
    const customer = await changeOrderStatusAction({ orderId: order.id, toStatus: "CANCELLED" })

    expect(guest).toMatchObject({
      status: "error",
      error: { type: "auth", message: "errors.UNAUTHORIZED" },
    })
    expect(customer).toMatchObject({
      status: "error",
      error: { type: "auth", message: "errors.FORBIDDEN" },
    })
    expect(errors.UNAUTHORIZED).toBe("Sesja wygasła. Zaloguj się ponownie.")
    expect(errors.FORBIDDEN).toBe("Nie masz uprawnień do tej operacji.")
    expect(await stored(order.id)).toEqual({ status: "PENDING", history: [] })
    expect(await stock()).toBe(stockBefore)
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it("niedozwolone przejście zwraca ORDER_INVALID_STATUS_TRANSITION bez zmiany, a nieznane id błąd nieoczekiwany", async () => {
    const order = await createOrder("PAID")

    const invalid = await changeOrderStatusAction({ orderId: order.id, toStatus: "DELIVERED" })
    const unknown = await changeOrderStatusAction({ orderId: randomUUID(), toStatus: "PAID" })

    expect(invalid).toMatchObject({
      status: "error",
      error: { type: "business", message: "errors.ORDER_INVALID_STATUS_TRANSITION" },
    })
    expect(errors.ORDER_INVALID_STATUS_TRANSITION).toBe(
      "Ta zmiana statusu zamówienia jest niedozwolona",
    )
    expect(await stored(order.id)).toEqual({ status: "PAID", history: [] })
    expect(unknown).toMatchObject({
      status: "error",
      error: { type: "server", message: "errors.unexpected" },
    })
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it("zmiana na SHIPPED i DELIVERED planuje przez after() mail o statusie z id zamówienia i nowym statusem, a zmiana na PAID, PROCESSING, CANCELLED i nieudana zmiana nie planują nic", async () => {
    const order = await createOrder("PENDING")

    await changeOrderStatusAction({ orderId: order.id, toStatus: "PAID" })
    await changeOrderStatusAction({ orderId: order.id, toStatus: "PROCESSING" })
    const invalid = await changeOrderStatusAction({ orderId: order.id, toStatus: "DELIVERED" })

    expect(invalid).toMatchObject({ status: "error", error: { type: "business" } })
    expect(scheduled.callbacks).toHaveLength(0)

    const shipped = await changeOrderStatusAction({ orderId: order.id, toStatus: "SHIPPED" })

    expect(shipped).toEqual({ status: "success", data: { status: "SHIPPED" } })
    expect(scheduled.callbacks).toHaveLength(1)
    expect(sendOrderStatusEmail).not.toHaveBeenCalled()
    await scheduled.callbacks[0]!()
    expect(sendOrderStatusEmail).toHaveBeenCalledExactlyOnceWith(order.id, "SHIPPED")

    scheduled.callbacks = []
    sendOrderStatusEmail.mockClear()
    const delivered = await changeOrderStatusAction({ orderId: order.id, toStatus: "DELIVERED" })

    expect(delivered).toEqual({ status: "success", data: { status: "DELIVERED" } })
    expect(scheduled.callbacks).toHaveLength(1)
    await scheduled.callbacks[0]!()
    expect(sendOrderStatusEmail).toHaveBeenCalledExactlyOnceWith(order.id, "DELIVERED")

    const cancellable = await createOrder("PENDING")
    scheduled.callbacks = []
    await changeOrderStatusAction({ orderId: cancellable.id, toStatus: "CANCELLED" })
    expect(scheduled.callbacks).toHaveLength(0)
  })
})
