import Stripe from "stripe"
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

// Realna baza (Prisma → DATABASE_URL), Resend odpowiada MSW (tests/mocks/handlers.ts). Zdarzenia Stripe są
// podpisywane w teście tym samym sekretem, który widzi webhook. after() zbiera callbacki, a test uruchamia je
// sam, żeby sprawdzić, że mail idzie dopiero po odpowiedzi. reportError (mail) czyta sesję: auth jest mockowane.
vi.mock("@/lib/auth/auth", () => ({
  auth: vi.fn(async () => null),
  signIn: vi.fn(),
  signOut: vi.fn(),
}))

const scheduled = vi.hoisted(() => ({ callbacks: [] as Array<() => unknown> }))
vi.mock("next/server", () => ({
  after: vi.fn((callback: () => unknown) => {
    scheduled.callbacks.push(callback)
  }),
}))

// reportError to granica do Sentry: test sprawdza tylko, czy webhook je zgłosił i z jakim tagiem.
const reportErrorMock = vi.hoisted(() => ({ fn: vi.fn(async () => {}) }))
vi.mock("@/lib/observability/report-error", () => ({ reportError: reportErrorMock.fn }))

// env.ts waliduje process.env raz, przy imporcie — sekret webhooka i Resend przez nakładkę na env.
const envOverrides = vi.hoisted(() => ({}) as Record<string, string | undefined>)
vi.mock("@/env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/env")>()
  const env = new Proxy(actual.env, {
    get: (target, key: string) => (key in envOverrides ? envOverrides[key] : target[key as never]),
  })
  return { env }
})

import { POST } from "@/app/api/webhooks/stripe/route"
import { prisma } from "@/lib/db/prisma"
import { server } from "../mocks/server"

const WEBHOOK_SECRET = "whsec_test_stripe_webhook"
const ORDER_EMAIL = "stripe-webhook@desk-gear.test"
const ORDER_PREFIX = "TEST-SWH-"
const EVENT_PREFIX = "evt_test_swh_"
const LATEST_SESSION_ID = "cs_test_swh_latest"
const OLDER_SESSION_ID = "cs_test_swh_older"
const RESEND_URL = "https://api.resend.com/emails"
const PRODUCT_SLUG = "stripe-webhook-product"
const ATTRS = { categoryType: "keyboard", layout: "TKL", switch: "Brown", color: "Czarny" }
const ITEM_QUANTITY = 3

let sequence = 0
let resendRequests: Request[] = []
let variantId: string

async function purgeTestData() {
  await prisma.order.deleteMany({ where: { orderNumber: { startsWith: ORDER_PREFIX } } })
  await prisma.processedStripeEvent.deleteMany({
    where: { stripeEventId: { startsWith: EVENT_PREFIX } },
  })
}

async function purgeTestProduct() {
  await prisma.order.deleteMany({ where: { orderNumber: { startsWith: ORDER_PREFIX } } })
  await prisma.product.deleteMany({ where: { slug: PRODUCT_SLUG } })
}

async function stock() {
  return (await prisma.productVariant.findUniqueOrThrow({ where: { id: variantId } })).stockQuantity
}

async function createPendingOrder({ invoiceRequired = false } = {}) {
  sequence += 1
  return prisma.order.create({
    data: {
      orderNumber: `${ORDER_PREFIX}${Date.now()}-${sequence}`,
      email: ORDER_EMAIL,
      status: "PENDING",
      subtotal: "100.00",
      shipping: "0.00",
      total: "100.00",
      shippingMethod: "COURIER",
      shippingAddress: {
        fullName: "Jan Kowalski",
        line1: "ul. Testowa 1",
        city: "Warszawa",
        postalCode: "00-001",
        country: "Polska",
      },
      invoiceRequired,
      stripeCheckoutSessionId: LATEST_SESSION_ID,
      statusChanges: { create: { fromStatus: null, toStatus: "PENDING" } },
      items: {
        create: [
          {
            variantId,
            quantity: ITEM_QUANTITY,
            unitPrice: "100.00",
            productNameSnapshot: "Produkt testowy",
            variantAttributesSnapshot: ATTRS,
          },
        ],
      },
    },
  })
}

function expiredSessionEvent(eventId: string, orderId: string, sessionId: string): string {
  return JSON.stringify({
    id: eventId,
    object: "event",
    type: "checkout.session.expired",
    data: {
      object: {
        id: sessionId,
        object: "checkout.session",
        client_reference_id: orderId,
        payment_status: "unpaid",
      },
    },
  })
}

function paidSessionEvent(eventId: string, orderId: string, sessionId: string): string {
  return JSON.stringify({
    id: eventId,
    object: "event",
    type: "checkout.session.completed",
    data: {
      object: {
        id: sessionId,
        object: "checkout.session",
        client_reference_id: orderId,
        payment_status: "paid",
      },
    },
  })
}

function sessionEvent(eventId: string, type: string, session: Record<string, unknown>): string {
  return JSON.stringify({
    id: eventId,
    object: "event",
    type,
    data: { object: { id: LATEST_SESSION_ID, object: "checkout.session", ...session } },
  })
}

function webhookRequest(payload: string, signature?: string): Request {
  return new Request("https://deskgear.test/api/webhooks/stripe", {
    method: "POST",
    headers: signature === undefined ? {} : { "stripe-signature": signature },
    body: payload,
  })
}

function signed(payload: string, secret = WEBHOOK_SECRET): Request {
  return webhookRequest(payload, Stripe.webhooks.generateTestHeaderString({ payload, secret }))
}

async function orderState(orderId: string) {
  const order = await prisma.order.findUniqueOrThrow({ where: { id: orderId } })
  const history = await prisma.orderStatusChange.findMany({
    where: { orderId },
    orderBy: [{ changedAt: "asc" }, { id: "asc" }],
  })
  return { status: order.status, history }
}

async function processedEvents(eventId: string) {
  return prisma.processedStripeEvent.findMany({ where: { stripeEventId: eventId } })
}

async function runScheduled() {
  for (const callback of scheduled.callbacks) await callback()
}

beforeAll(async () => {
  await purgeTestProduct()
  const category = await prisma.category.findFirstOrThrow()
  const product = await prisma.product.create({
    data: {
      slug: PRODUCT_SLUG,
      name: "Produkt testowy",
      description: "Opis.",
      categoryId: category.id,
      variants: {
        create: [{ sku: "SWH-A", attributes: ATTRS, priceGross: "100", stockQuantity: 50 }],
      },
    },
    include: { variants: true },
  })
  variantId = product.variants[0]!.id
})

beforeEach(async () => {
  scheduled.callbacks = []
  for (const key of Object.keys(envOverrides)) delete envOverrides[key]
  envOverrides.STRIPE_WEBHOOK_SECRET = WEBHOOK_SECRET
  envOverrides.RESEND_API_KEY = "re_test_key"
  envOverrides.EMAIL_FROM = "Desk Gear <onboarding@resend.dev>"
  envOverrides.AUTH_URL = "https://deskgear.test"
  resendRequests = []
  server.events.on("request:match", ({ request }) => {
    if (request.url === RESEND_URL) resendRequests.push(request.clone())
  })
  await purgeTestData()
})

afterEach(() => {
  reportErrorMock.fn.mockClear()
  server.events.removeAllListeners()
  vi.restoreAllMocks()
})

afterAll(async () => {
  await purgeTestData()
  await purgeTestProduct()
  await prisma.$disconnect()
})

describe("POST /api/webhooks/stripe", () => {
  it("odrzuca zdarzenie bez podpisu, z podpisem innym sekretem i ze zmienionym ciałem: 400, zamówienie zostaje PENDING bez wpisu zdarzenia", async () => {
    const order = await createPendingOrder()
    const eventId = `${EVENT_PREFIX}bad-signature`
    const payload = paidSessionEvent(eventId, order.id, LATEST_SESSION_ID)
    const validSignature = Stripe.webhooks.generateTestHeaderString({
      payload,
      secret: WEBHOOK_SECRET,
    })
    const tampered = payload.replace('"paid"', '"paid" ')

    const responses = [
      await POST(webhookRequest(payload)),
      await POST(signed(payload, "whsec_test_other_secret")),
      await POST(webhookRequest(tampered, validSignature)),
    ]

    expect(responses.map((response) => response.status)).toEqual([400, 400, 400])
    const state = await orderState(order.id)
    expect(state.status).toBe("PENDING")
    expect(state.history).toHaveLength(1)
    expect(await processedEvents(eventId)).toHaveLength(0)
    expect(scheduled.callbacks).toHaveLength(0)
  })

  it("opłacona starsza sesja zmienia zamówienie na PAID z systemowym wpisem historii i jednym wierszem zdarzenia, mail idzie przez after(); powtórzone zdarzenie niczego nie zmienia", async () => {
    const order = await createPendingOrder()
    const eventId = `${EVENT_PREFIX}paid`
    const payload = paidSessionEvent(eventId, order.id, OLDER_SESSION_ID)

    const response = await POST(signed(payload))

    expect(response.status).toBe(200)
    const state = await orderState(order.id)
    expect(state.status).toBe("PAID")
    expect(state.history).toHaveLength(2)
    expect(state.history[1]).toMatchObject({
      fromStatus: "PENDING",
      toStatus: "PAID",
      changedById: null,
      reason: "Stripe: płatność potwierdzona",
    })
    expect(await processedEvents(eventId)).toHaveLength(1)
    expect(scheduled.callbacks).toHaveLength(1)
    expect(resendRequests).toHaveLength(0)

    await runScheduled()

    expect(resendRequests).toHaveLength(1)
    const body = (await resendRequests[0]!.json()) as { to: string | string[]; subject: string }
    expect([body.to].flat()).toEqual([ORDER_EMAIL])
    expect(body.subject).toBe(`Potwierdzenie zamówienia ${order.orderNumber}`)

    scheduled.callbacks = []
    const repeated = await POST(signed(payload))

    expect(repeated.status).toBe(200)
    expect((await orderState(order.id)).history).toHaveLength(2)
    expect(await processedEvents(eventId)).toHaveLength(1)
    expect(scheduled.callbacks).toHaveLength(0)
  })

  it("opłacona sesja zamówienia z fakturą zapisuje PAID razem z rekordem faktury; gdy rekord nie powstaje, 500 i zamówienie zostaje PENDING bez wiersza zdarzenia", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    const order = await createPendingOrder({ invoiceRequired: true })
    const eventId = `${EVENT_PREFIX}paid-invoice`

    const response = await POST(signed(paidSessionEvent(eventId, order.id, LATEST_SESSION_ID)))

    expect(response.status).toBe(200)
    expect((await orderState(order.id)).status).toBe("PAID")
    const invoice = await prisma.invoice.findUnique({ where: { orderId: order.id } })
    expect(invoice?.number).toMatch(/^FV\/\d{4}\/\d{4,}$/)

    // Istniejąca faktura zamówienia: drugi rekord łamie unikalne `order_id`, więc zmiana na PAID się cofa.
    const blocked = await createPendingOrder({ invoiceRequired: true })
    await prisma.invoice.create({
      data: {
        orderId: blocked.id,
        number: `${ORDER_PREFIX}FV-${Date.now()}`,
        saleDate: new Date("2026-12-16T00:00:00Z"),
      },
    })
    const blockedEventId = `${EVENT_PREFIX}paid-invoice-failed`

    const failed = await POST(
      signed(paidSessionEvent(blockedEventId, blocked.id, LATEST_SESSION_ID)),
    )

    expect(failed.status).toBe(500)
    const state = await orderState(blocked.id)
    expect(state.status).toBe("PENDING")
    expect(state.history).toHaveLength(1)
    expect(await processedEvents(blockedEventId)).toHaveLength(0)
    // Tylko mail pierwszego, udanego opłacenia.
    expect(scheduled.callbacks).toHaveLength(1)
  })

  it("dwie równoległe dostawy tego samego zdarzenia: obie 200, jedna zmiana na PAID, jeden wiersz zdarzenia i jeden mail", async () => {
    const order = await createPendingOrder()
    const eventId = `${EVENT_PREFIX}concurrent`
    const payload = paidSessionEvent(eventId, order.id, LATEST_SESSION_ID)

    const responses = await Promise.all([POST(signed(payload)), POST(signed(payload))])

    expect(responses.map((response) => response.status)).toEqual([200, 200])
    const state = await orderState(order.id)
    expect(state.status).toBe("PAID")
    expect(state.history.filter((change) => change.toStatus === "PAID")).toHaveLength(1)
    expect(await processedEvents(eventId)).toHaveLength(1)
    expect(scheduled.callbacks).toHaveLength(1)
  })

  it("wygaśnięcie starszej sesji niczego nie zmienia i loguje; wygaśnięcie ostatniej anuluje zamówienie z systemowym wpisem historii, zwrotem stanu i jednym wierszem zdarzenia, bez maila; powtórzone zdarzenie niczego nie zmienia", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {})
    const order = await createPendingOrder()
    const stockBefore = await stock()
    const olderEventId = `${EVENT_PREFIX}expired-older`
    const latestEventId = `${EVENT_PREFIX}expired-latest`

    const older = await POST(signed(expiredSessionEvent(olderEventId, order.id, OLDER_SESSION_ID)))

    expect(older.status).toBe(200)
    const afterOlder = await orderState(order.id)
    expect(afterOlder.status).toBe("PENDING")
    expect(afterOlder.history).toHaveLength(1)
    expect(await stock()).toBe(stockBefore)
    expect(await processedEvents(olderEventId)).toHaveLength(0)
    expect(info).toHaveBeenCalledWith(
      expect.stringContaining("[stripe-webhook]"),
      expect.objectContaining({ eventId: olderEventId, sessionId: OLDER_SESSION_ID }),
    )

    const payload = expiredSessionEvent(latestEventId, order.id, LATEST_SESSION_ID)
    const latest = await POST(signed(payload))

    expect(latest.status).toBe(200)
    const afterLatest = await orderState(order.id)
    expect(afterLatest.status).toBe("CANCELLED")
    expect(afterLatest.history).toHaveLength(2)
    expect(afterLatest.history[1]).toMatchObject({
      fromStatus: "PENDING",
      toStatus: "CANCELLED",
      changedById: null,
      reason: "Stripe: sesja płatności wygasła",
    })
    expect(await stock()).toBe(stockBefore + ITEM_QUANTITY)
    expect(await processedEvents(latestEventId)).toHaveLength(1)
    expect(scheduled.callbacks).toHaveLength(0)
    expect(resendRequests).toHaveLength(0)

    const repeated = await POST(signed(payload))

    expect(repeated.status).toBe(200)
    expect((await orderState(order.id)).history).toHaveLength(2)
    expect(await stock()).toBe(stockBefore + ITEM_QUANTITY)
    expect(await processedEvents(latestEventId)).toHaveLength(1)
    expect(scheduled.callbacks).toHaveLength(0)
  })

  it("wygaśnięcie ostatniej sesji równolegle z opłaceniem starszej: wygrywa jedna zmiana, a jej status, zwrot stanu i wiersz zdarzenia zapisują się razem", async () => {
    const order = await createPendingOrder()
    const stockBefore = await stock()
    const paidEventId = `${EVENT_PREFIX}race-paid`
    const expiredEventId = `${EVENT_PREFIX}race-expired`

    const responses = await Promise.all([
      POST(signed(paidSessionEvent(paidEventId, order.id, OLDER_SESSION_ID))),
      POST(signed(expiredSessionEvent(expiredEventId, order.id, LATEST_SESSION_ID))),
    ])

    expect(responses.map((response) => response.status)).toEqual([200, 200])
    const state = await orderState(order.id)
    expect(state.history).toHaveLength(2)
    const paidRows = (await processedEvents(paidEventId)).length
    const expiredRows = (await processedEvents(expiredEventId)).length
    if (state.status === "PAID") {
      expect({ paidRows, expiredRows }).toEqual({ paidRows: 1, expiredRows: 0 })
      expect(await stock()).toBe(stockBefore)
      expect(scheduled.callbacks).toHaveLength(1)
    } else {
      expect(state.status).toBe("CANCELLED")
      expect({ paidRows, expiredRows }).toEqual({ paidRows: 0, expiredRows: 1 })
      expect(await stock()).toBe(stockBefore + ITEM_QUANTITY)
      expect(scheduled.callbacks).toHaveLength(0)
    }
  })

  it("opłacona sesja zamówienia, które nie jest już PENDING: 200 bez zmian i bez wiersza zdarzenia, log i zgłoszenie do Sentry; wygaśnięcie takiego zamówienia tylko loguje", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {})
    const order = await createPendingOrder()
    await prisma.order.update({ where: { id: order.id }, data: { status: "CANCELLED" } })
    const paidEventId = `${EVENT_PREFIX}paid-not-pending`
    const expiredEventId = `${EVENT_PREFIX}expired-not-pending`

    const paid = await POST(signed(paidSessionEvent(paidEventId, order.id, LATEST_SESSION_ID)))

    expect(paid.status).toBe(200)
    expect((await orderState(order.id)).status).toBe("CANCELLED")
    expect((await orderState(order.id)).history).toHaveLength(1)
    expect(await processedEvents(paidEventId)).toHaveLength(0)
    expect(scheduled.callbacks).toHaveLength(0)
    expect(info).toHaveBeenCalledWith(
      expect.stringContaining("[stripe-webhook]"),
      expect.objectContaining({ eventId: paidEventId, orderNumber: order.orderNumber }),
    )
    expect(reportErrorMock.fn).toHaveBeenCalledTimes(1)
    expect(reportErrorMock.fn).toHaveBeenCalledWith(expect.any(Error), {
      source: "stripe-webhook",
    })

    reportErrorMock.fn.mockClear()
    const expired = await POST(
      signed(expiredSessionEvent(expiredEventId, order.id, LATEST_SESSION_ID)),
    )

    expect(expired.status).toBe(200)
    expect((await orderState(order.id)).status).toBe("CANCELLED")
    expect(await processedEvents(expiredEventId)).toHaveLength(0)
    expect(info).toHaveBeenCalledWith(
      expect.stringContaining("[stripe-webhook]"),
      expect.objectContaining({ eventId: expiredEventId, orderNumber: order.orderNumber }),
    )
    expect(reportErrorMock.fn).not.toHaveBeenCalled()
  })

  it("zdarzenie nieobsługiwanego typu: 200 bez zmian i bez wiersza zdarzenia, log bez zgłoszenia do Sentry", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {})
    const order = await createPendingOrder()
    const eventId = `${EVENT_PREFIX}unhandled-type`
    const payload = sessionEvent(eventId, "payment_intent.created", {
      client_reference_id: order.id,
    })

    const response = await POST(signed(payload))

    expect(response.status).toBe(200)
    const state = await orderState(order.id)
    expect(state.status).toBe("PENDING")
    expect(state.history).toHaveLength(1)
    expect(await processedEvents(eventId)).toHaveLength(0)
    expect(scheduled.callbacks).toHaveLength(0)
    expect(info).toHaveBeenCalledWith(
      expect.stringContaining("[stripe-webhook]"),
      expect.objectContaining({ eventId }),
    )
    expect(reportErrorMock.fn).not.toHaveBeenCalled()
  })

  it("zdarzenie bez client_reference_id, z zamówieniem spoza bazy albo z sesją nieopłaconą: 200 bez zmian i bez wiersza zdarzenia, tylko log", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {})
    const order = await createPendingOrder()
    const cases = [
      {
        eventId: `${EVENT_PREFIX}no-reference`,
        payload: sessionEvent(`${EVENT_PREFIX}no-reference`, "checkout.session.completed", {
          payment_status: "paid",
        }),
      },
      {
        eventId: `${EVENT_PREFIX}unknown-order`,
        payload: paidSessionEvent(
          `${EVENT_PREFIX}unknown-order`,
          "00000000-0000-4000-8000-000000000000",
          LATEST_SESSION_ID,
        ),
      },
      {
        eventId: `${EVENT_PREFIX}foreign-reference`,
        payload: paidSessionEvent(
          `${EVENT_PREFIX}foreign-reference`,
          "not-an-order-id",
          LATEST_SESSION_ID,
        ),
      },
      {
        eventId: `${EVENT_PREFIX}unpaid`,
        payload: sessionEvent(`${EVENT_PREFIX}unpaid`, "checkout.session.completed", {
          client_reference_id: order.id,
          payment_status: "unpaid",
        }),
      },
    ]

    for (const { eventId, payload } of cases) {
      info.mockClear()
      const response = await POST(signed(payload))

      expect(response.status).toBe(200)
      expect(await processedEvents(eventId)).toHaveLength(0)
      expect(info).toHaveBeenCalledWith(
        expect.stringContaining("[stripe-webhook]"),
        expect.objectContaining({ eventId }),
      )
    }

    const state = await orderState(order.id)
    expect(state.status).toBe("PENDING")
    expect(state.history).toHaveLength(1)
    expect(scheduled.callbacks).toHaveLength(0)
    expect(reportErrorMock.fn).not.toHaveBeenCalled()
  })

  it("nieoczekiwany błąd przy obsłudze podpisanego zdarzenia: 500, log i zgłoszenie do Sentry, zamówienie zostaje PENDING bez wiersza zdarzenia i bez maila", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {})
    const order = await createPendingOrder()
    const eventId = `${EVENT_PREFIX}unexpected-error`
    const failure = new Error("baza niedostępna")
    vi.spyOn(prisma, "$transaction").mockRejectedValueOnce(failure)

    const response = await POST(signed(paidSessionEvent(eventId, order.id, LATEST_SESSION_ID)))

    expect(response.status).toBe(500)
    expect(reportErrorMock.fn).toHaveBeenCalledTimes(1)
    expect(reportErrorMock.fn).toHaveBeenCalledWith(failure, { source: "stripe-webhook" })
    expect(logged).toHaveBeenCalledWith(expect.stringContaining("[stripe-webhook]"), failure)
    const state = await orderState(order.id)
    expect(state.status).toBe("PENDING")
    expect(state.history).toHaveLength(1)
    expect(await processedEvents(eventId)).toHaveLength(0)
    expect(scheduled.callbacks).toHaveLength(0)
  })

  it("brak STRIPE_WEBHOOK_SECRET: żadne zdarzenie nie jest przetwarzane, 500, log i zgłoszenie błędu konfiguracji do Sentry", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {})
    const order = await createPendingOrder()
    const eventId = `${EVENT_PREFIX}no-secret`
    envOverrides.STRIPE_WEBHOOK_SECRET = undefined

    const response = await POST(signed(paidSessionEvent(eventId, order.id, LATEST_SESSION_ID)))

    expect(response.status).toBe(500)
    expect(reportErrorMock.fn).toHaveBeenCalledTimes(1)
    expect(reportErrorMock.fn).toHaveBeenCalledWith(
      expect.objectContaining({ message: expect.stringContaining("STRIPE_WEBHOOK_SECRET") }),
      { source: "stripe-webhook" },
    )
    expect(logged).toHaveBeenCalledWith(
      expect.stringContaining("[stripe-webhook]"),
      expect.any(Error),
    )
    const state = await orderState(order.id)
    expect(state.status).toBe("PENDING")
    expect(state.history).toHaveLength(1)
    expect(await processedEvents(eventId)).toHaveLength(0)
    expect(scheduled.callbacks).toHaveLength(0)
  })
})
