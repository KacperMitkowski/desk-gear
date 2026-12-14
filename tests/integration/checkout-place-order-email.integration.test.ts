import { http, HttpResponse } from "msw"
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type MockInstance,
} from "vitest"

// Realna baza (Prisma → DATABASE_URL), Resend odpowiada MSW (tests/mocks/handlers.ts). Sesja, cookies,
// revalidatePath i after() są mockowane: next/headers i next/server nie działają w node-owym Vitest.
// after() zbiera callbacki, a test uruchamia je sam, żeby sprawdzić, że mail idzie dopiero po odpowiedzi akcji.
const session = vi.hoisted(() => ({ userId: null as string | null }))
vi.mock("@/lib/auth/auth", () => ({
  auth: vi.fn(async () => (session.userId ? { user: { id: session.userId } } : null)),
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

const scheduled = vi.hoisted(() => ({ callbacks: [] as Array<() => unknown> }))
vi.mock("next/server", () => ({
  after: vi.fn((callback: () => unknown) => {
    scheduled.callbacks.push(callback)
  }),
}))

// env.ts waliduje process.env raz, przy imporcie — testy włączają Resend przez nakładkę na env.
const envOverrides = vi.hoisted(() => ({}) as Record<string, string | undefined>)
vi.mock("@/env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/env")>()
  const env = new Proxy(actual.env, {
    get: (target, key: string) => (key in envOverrides ? envOverrides[key] : target[key as never]),
  })
  return { env }
})

import { placeOrderAction } from "@/features/orders/actions/place-order.action"
import { prisma } from "@/lib/db/prisma"
import { server } from "../mocks/server"

const CUSTOMER_EMAIL = "checkout-email-customer@desk-gear.test"
const ORDER_EMAIL = "checkout-email-order@desk-gear.test"
const PRODUCT_SLUG = "checkout-email-product"
const GUEST_TOKEN = "checkout-email-guest"
const RESEND_URL = "https://api.resend.com/emails"
// Adres strony płatności, który zwraca mock Stripe (tests/mocks/handlers.ts).
const STRIPE_CHECKOUT_URL = "https://checkout.stripe.com/c/pay/cs_test_msw"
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

let customerId = ""
let variantId = ""

async function purgeTestData() {
  await prisma.order.deleteMany({ where: { email: { in: [ORDER_EMAIL, CUSTOMER_EMAIL] } } })
  await prisma.cart.deleteMany({
    where: {
      OR: [
        { guestToken: GUEST_TOKEN },
        { user: { email: CUSTOMER_EMAIL } },
        { items: { some: { variant: { product: { slug: PRODUCT_SLUG } } } } },
      ],
    },
  })
  await prisma.user.deleteMany({ where: { email: CUSTOMER_EMAIL } })
  await prisma.product.deleteMany({ where: { slug: PRODUCT_SLUG } })
}

beforeAll(async () => {
  await purgeTestData()
  const customer = await prisma.user.create({
    data: { email: CUSTOMER_EMAIL, passwordHash: "test-not-a-real-hash", role: "CUSTOMER" },
  })
  customerId = customer.id
  const category = await prisma.category.findFirstOrThrow()
  const product = await prisma.product.create({
    data: {
      slug: PRODUCT_SLUG,
      name: "Klawiatura mail",
      description: "Opis.",
      categoryId: category.id,
      variants: {
        create: [{ sku: "CHK-EML-A", attributes: ATTRS, priceGross: "19.99", stockQuantity: 50 }],
      },
    },
    include: { variants: true },
  })
  variantId = product.variants[0]!.id
})

afterAll(async () => {
  await purgeTestData()
  await prisma.$disconnect()
})

let resendRequests: Request[] = []
let consoleError: MockInstance<typeof console.error>

beforeEach(async () => {
  session.userId = null
  cookieJar.guestToken = undefined
  scheduled.callbacks = []
  for (const key of Object.keys(envOverrides)) delete envOverrides[key]
  envOverrides.STRIPE_SECRET_KEY = "sk_test_msw"
  envOverrides.RESEND_API_KEY = "re_test_key"
  envOverrides.EMAIL_FROM = "Desk Gear <onboarding@resend.dev>"
  envOverrides.AUTH_URL = "https://deskgear.test"
  resendRequests = []
  server.events.on("request:match", ({ request }) => {
    if (request.url === RESEND_URL) resendRequests.push(request.clone())
  })
  consoleError = vi.spyOn(console, "error").mockImplementation(() => {})
  await prisma.order.deleteMany({ where: { email: { in: [ORDER_EMAIL, CUSTOMER_EMAIL] } } })
  await prisma.cart.deleteMany({
    where: { OR: [{ guestToken: GUEST_TOKEN }, { userId: customerId }] },
  })
})

afterEach(() => {
  server.events.removeAllListeners()
  vi.restoreAllMocks()
})

async function runScheduled() {
  for (const callback of scheduled.callbacks) await callback()
}

describe("placeOrderAction: mail z potwierdzeniem", () => {
  it("gość: planuje wysyłkę przez after(), przed jego uruchomieniem nie woła Resend, a po nim wysyła jeden mail na adres z zamówienia", async () => {
    await prisma.cart.create({
      data: { guestToken: GUEST_TOKEN, items: { create: [{ variantId, quantity: 1 }] } },
    })
    cookieJar.guestToken = GUEST_TOKEN

    const result = await placeOrderAction(VALID_INPUT)

    const order = await prisma.order.findFirstOrThrow({ where: { email: ORDER_EMAIL } })
    expect(result).toEqual({ status: "success", data: STRIPE_CHECKOUT_URL })
    expect(scheduled.callbacks).toHaveLength(1)
    expect(resendRequests).toHaveLength(0)

    await runScheduled()

    expect(resendRequests).toHaveLength(1)
    const body = (await resendRequests[0]!.json()) as { to: string | string[]; subject: string }
    expect([body.to].flat()).toEqual([ORDER_EMAIL])
    expect(body.subject).toBe(`Potwierdzenie zamówienia ${order.orderNumber}`)
  })

  it("zalogowany klient: wysyła jeden mail na adres z formularza zamówienia", async () => {
    await prisma.cart.create({
      data: { userId: customerId, items: { create: [{ variantId, quantity: 2 }] } },
    })
    session.userId = customerId

    const result = await placeOrderAction(VALID_INPUT)

    expect(result.status).toBe("success")
    expect(scheduled.callbacks).toHaveLength(1)
    expect(resendRequests).toHaveLength(0)

    await runScheduled()

    expect(resendRequests).toHaveLength(1)
    const body = (await resendRequests[0]!.json()) as { to: string | string[] }
    expect([body.to].flat()).toEqual([ORDER_EMAIL])
  })

  it("gdy Resend odpowiada 500, zamówienie zostaje zapisane, akcja zwraca sukces z URL Stripe Checkout, a błąd jest logowany", async () => {
    server.use(
      http.post(RESEND_URL, () =>
        HttpResponse.json({ name: "application_error", message: "boom" }, { status: 500 }),
      ),
    )
    await prisma.cart.create({
      data: { guestToken: GUEST_TOKEN, items: { create: [{ variantId, quantity: 1 }] } },
    })
    cookieJar.guestToken = GUEST_TOKEN

    const result = await placeOrderAction(VALID_INPUT)
    await expect(runScheduled()).resolves.toBeUndefined()

    const order = await prisma.order.findFirstOrThrow({ where: { email: ORDER_EMAIL } })
    expect(result).toEqual({ status: "success", data: STRIPE_CHECKOUT_URL })
    expect(consoleError).toHaveBeenCalledWith("[order-confirmation] Nie udało się wysłać maila", {
      orderNumber: order.orderNumber,
      error: expect.any(Error),
    })
  })
})
