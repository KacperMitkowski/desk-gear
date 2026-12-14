import Stripe from "stripe"
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest"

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

let sequence = 0
let resendRequests: Request[] = []

async function purgeTestData() {
  await prisma.order.deleteMany({ where: { orderNumber: { startsWith: ORDER_PREFIX } } })
  await prisma.processedStripeEvent.deleteMany({
    where: { stripeEventId: { startsWith: EVENT_PREFIX } },
  })
}

async function createPendingOrder() {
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
      stripeCheckoutSessionId: LATEST_SESSION_ID,
      statusChanges: { create: { fromStatus: null, toStatus: "PENDING" } },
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
  server.events.removeAllListeners()
  vi.restoreAllMocks()
})

afterAll(async () => {
  await purgeTestData()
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
})
