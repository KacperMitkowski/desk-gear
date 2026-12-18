import { http, HttpResponse } from "msw"
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

// Realna baza (Prisma → DATABASE_URL), bez mockowania Prismy; Stripe odpowiada MSW. Testy sesji Stripe działają
// na env bez STRIPE_SECRET_KEY (R6): klucz z .env.local jest usuwany, zanim env.ts się załaduje. Test sesji
// włącza klucz przez nakładkę na env (env.ts waliduje process.env raz, przy imporcie).
vi.hoisted(() => {
  delete process.env.STRIPE_SECRET_KEY
  delete process.env.STRIPE_WEBHOOK_SECRET
})

const envOverrides = vi.hoisted(() => ({}) as Record<string, string | undefined>)
vi.mock("@/env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/env")>()
  const env = new Proxy(actual.env, {
    get: (target, key: string) => (key in envOverrides ? envOverrides[key] : target[key as never]),
  })
  return { env }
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

// Język żądania (D8): `getLocale()` wymaga konfiguracji żądania, test ustawia go sam.
const requestLocale = vi.hoisted(() => ({ value: "pl" as "pl" | "en" }))
vi.mock("next-intl/server", () => ({ getLocale: async () => requestLocale.value }))
vi.mock("next/server", () => ({ after: vi.fn() }))

const captureException = vi.hoisted(() => vi.fn())
vi.mock("@sentry/nextjs", () => ({ captureException, flush: vi.fn(async () => true) }))

import { after } from "next/server"

import { placeOrderAction } from "@/features/orders/actions/place-order.action"
import { prisma } from "@/lib/db/prisma"
import { stripeSessionFailureHandler } from "../mocks/handlers"
import { server } from "../mocks/server"

const ORDER_EMAIL = "checkout-session-order@desk-gear.test"
const PRODUCT_SLUG = "checkout-session-product"
const GUEST_TOKEN = "checkout-session-guest"
const ATTRS = { categoryType: "keyboard", layout: "TKL", switch: "Brown", color: "Czarny" }
const ATTRS_B = { categoryType: "keyboard", layout: "TKL", switch: "Red", color: "Biały" }
const STRIPE_SESSIONS_URL = "https://api.stripe.com/v1/checkout/sessions"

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
let variantBId = ""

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
        create: [
          { sku: "CHS-A", attributes: ATTRS, priceGross: "19.99", stockQuantity: 10 },
          { sku: "CHS-B", attributes: ATTRS_B, priceGross: "5.50", stockQuantity: 10 },
        ],
      },
    },
    include: { variants: true },
  })
  variantId = product.variants.find((variant) => variant.sku === "CHS-A")!.id
  variantBId = product.variants.find((variant) => variant.sku === "CHS-B")!.id
})

beforeEach(async () => {
  session.userId = null
  requestLocale.value = "pl"
  for (const key of Object.keys(envOverrides)) delete envOverrides[key]
  cookieJar.guestToken = undefined
  cookieSet.mockClear()
  cookieDelete.mockClear()
  revalidatePath.mockClear()
  captureException.mockClear()
  await prisma.order.deleteMany({ where: { email: ORDER_EMAIL } })
  await prisma.cart.deleteMany({ where: { guestToken: GUEST_TOKEN } })
  await prisma.productVariant.updateMany({
    where: { id: { in: [variantId, variantBId] } },
    data: { stockQuantity: 10 },
  })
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

describe("placeOrderAction: sesja Stripe Checkout", () => {
  it("po zapisaniu zamówienia tworzy sesję z osobną linią na pozycję, kartą, e-mailem, wygaśnięciem po 30 minutach, id zamówienia i adresami powrotu oraz zapisuje jej id", async () => {
    envOverrides.STRIPE_SECRET_KEY = "sk_test_msw"
    let sent: URLSearchParams | undefined
    let secondsAtRequest = 0
    server.use(
      http.post(STRIPE_SESSIONS_URL, async ({ request }) => {
        secondsAtRequest = Math.floor(Date.now() / 1000)
        sent = new URLSearchParams(await request.text())
        return HttpResponse.json({
          id: "cs_test_session_1",
          object: "checkout.session",
          url: "https://checkout.stripe.com/c/pay/cs_test_session_1",
        })
      }),
    )
    await prisma.cart.create({
      data: {
        guestToken: GUEST_TOKEN,
        items: {
          create: [
            { variantId, quantity: 2 },
            { variantId: variantBId, quantity: 1 },
          ],
        },
      },
    })
    cookieJar.guestToken = GUEST_TOKEN

    const result = await placeOrderAction(VALID_INPUT)

    const order = await prisma.order.findFirstOrThrow({ where: { email: ORDER_EMAIL } })
    expect(result).toEqual({
      status: "success",
      data: "https://checkout.stripe.com/c/pay/cs_test_session_1",
    })
    expect(order.stripeCheckoutSessionId).toBe("cs_test_session_1")
    expect(sent).toBeDefined()
    const body = sent!
    expect(body.get("mode")).toBe("payment")
    expect(body.get("locale")).toBe("pl")
    expect(body.getAll("allowed_payment_method_types[0]")).toEqual(["card"])
    expect(body.get("allowed_payment_method_types[1]")).toBeNull()
    expect(body.get("customer_email")).toBe(ORDER_EMAIL)
    expect(body.get("client_reference_id")).toBe(order.id)
    expect(body.get("success_url")).toBe(
      `${process.env.AUTH_URL}/checkout/${order.orderNumber}/thank-you`,
    )
    expect(body.get("cancel_url")).toBe(
      `${process.env.AUTH_URL}/checkout/${order.orderNumber}/payment`,
    )
    // 30 minut od chwili żądania do Stripe (bez czasu zapisu zamówienia w bazie), z zapasem poniżej minuty.
    const lifetime = Number(body.get("expires_at")) - secondsAtRequest
    expect(lifetime).toBeGreaterThanOrEqual(30 * 60)
    expect(lifetime).toBeLessThanOrEqual(31 * 60 + 5)

    const lines = [0, 1, 2].map((index) => ({
      name: body.get(`line_items[${index}][price_data][product_data][name]`),
      unitAmount: body.get(`line_items[${index}][price_data][unit_amount]`),
      currency: body.get(`line_items[${index}][price_data][currency]`),
      quantity: body.get(`line_items[${index}][quantity]`),
    }))
    expect(lines[2]).toEqual({ name: null, unitAmount: null, currency: null, quantity: null })
    expect(lines.slice(0, 2)).toEqual(
      expect.arrayContaining([
        {
          name: "Klawiatura sesja (Kolor: Czarny · Układ: TKL · Przełącznik: Brown)",
          unitAmount: "1999",
          currency: "pln",
          quantity: "2",
        },
        {
          name: "Klawiatura sesja (Kolor: Biały · Układ: TKL · Przełącznik: Red)",
          unitAmount: "550",
          currency: "pln",
          quantity: "1",
        },
      ]),
    )
  })

  it("zamówienie złożone w „en” otwiera sesję z locale „en” i angielskimi etykietami atrybutów, a nazwa produktu i wartości atrybutów zostają z zamówienia", async () => {
    envOverrides.STRIPE_SECRET_KEY = "sk_test_msw"
    requestLocale.value = "en"
    let sent: URLSearchParams | undefined
    server.use(
      http.post(STRIPE_SESSIONS_URL, async ({ request }) => {
        sent = new URLSearchParams(await request.text())
        return HttpResponse.json({
          id: "cs_test_session_en",
          object: "checkout.session",
          url: "https://checkout.stripe.com/c/pay/cs_test_session_en",
        })
      }),
    )
    await prisma.cart.create({
      data: { guestToken: GUEST_TOKEN, items: { create: [{ variantId, quantity: 2 }] } },
    })
    cookieJar.guestToken = GUEST_TOKEN

    const result = await placeOrderAction(VALID_INPUT)

    expect(result).toEqual({
      status: "success",
      data: "https://checkout.stripe.com/c/pay/cs_test_session_en",
    })
    const order = await prisma.order.findFirstOrThrow({ where: { email: ORDER_EMAIL } })
    expect(order.locale).toBe("en")
    expect(sent!.get("locale")).toBe("en")
    expect(sent!.get("line_items[0][price_data][product_data][name]")).toBe(
      "Klawiatura sesja (Colour: Czarny · Layout: TKL · Switch: Brown)",
    )
  })

  it("gdy Stripe odrzuca utworzenie sesji, zgłasza błąd do Sentry, zostawia zamówienie PENDING z zarezerwowanym stanem i zwraca stronę płatności z flagą problemu, a cookies i odświeżenie layoutu idą jak przy sukcesie, bez maila i bez after()", async () => {
    envOverrides.STRIPE_SECRET_KEY = "sk_test_msw"
    server.use(stripeSessionFailureHandler)
    await prisma.cart.create({
      data: { guestToken: GUEST_TOKEN, items: { create: [{ variantId, quantity: 2 }] } },
    })
    cookieJar.guestToken = GUEST_TOKEN
    vi.mocked(after).mockClear()

    const result = await placeOrderAction(VALID_INPUT)

    const order = await prisma.order.findFirstOrThrow({ where: { email: ORDER_EMAIL } })
    expect(result).toEqual({
      status: "success",
      data: `/checkout/${order.orderNumber}/payment?paymentProblem=1`,
    })
    expect(captureException).toHaveBeenCalledTimes(1)
    expect(captureException.mock.calls[0]![1]).toMatchObject({
      tags: { source: "checkout-session", orderNumber: order.orderNumber },
    })
    expect(order.status).toBe("PENDING")
    expect(order.stripeCheckoutSessionId).toBeNull()
    const variant = await prisma.productVariant.findUniqueOrThrow({ where: { id: variantId } })
    expect(variant.stockQuantity).toBe(8)
    expect(await prisma.cart.count({ where: { guestToken: GUEST_TOKEN } })).toBe(0)

    expect(cookieDelete).toHaveBeenCalledTimes(1)
    expect(cookieSet).toHaveBeenCalledWith("__dg_order", expect.any(String), expect.anything())
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout")
    expect(after).not.toHaveBeenCalled()
  })
})
