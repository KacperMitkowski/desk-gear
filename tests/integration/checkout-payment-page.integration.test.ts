import { http, HttpResponse } from "msw"
import { NextIntlClientProvider } from "next-intl"
import { createElement, type ComponentProps, type ReactNode } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

// Realna baza (Prisma → DATABASE_URL), bez mockowania Prismy; Stripe odpowiada MSW. Sesja (auth) i cookies są mockowane
// jak w checkout-thank-you: next/headers nie działa w node-owym Vitest. `notFound()` i `redirect()` są prawdziwe.
// Klucz Stripe z .env.local jest usuwany, zanim env.ts się załaduje; test włącza własny przez nakładkę na env.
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

const captureException = vi.hoisted(() => vi.fn())
vi.mock("@sentry/nextjs", () => ({ captureException, flush: vi.fn(async () => true) }))

const session = vi.hoisted(() => ({ userId: null as string | null }))
vi.mock("@/lib/auth/auth", () => ({
  auth: vi.fn(async () => (session.userId ? { user: { id: session.userId } } : null)),
  signIn: vi.fn(),
  signOut: vi.fn(),
}))

const cookieJar = vi.hoisted(() => ({ value: undefined as string | undefined }))
vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    get: (name: string) =>
      name === "__dg_order" && cookieJar.value !== undefined
        ? { name, value: cookieJar.value }
        : undefined,
  })),
}))

// Strona bierze teksty z getTranslations, które wymaga konfiguracji żądania (cookies, headers); test podaje tłumacza PL z tych samych komunikatów.
vi.mock("next-intl/server", async () => {
  const { createTranslator } = await import("next-intl")
  const { messages } = await import("@/i18n/messages")
  return {
    getTranslations: async (namespace?: string) =>
      createTranslator({
        locale: "pl",
        messages: messages as never,
        namespace: namespace as never,
      }),
  }
})

import { notFound } from "next/navigation"

import PaymentPage from "@/app/checkout/[orderNumber]/payment/page"
import { retryPaymentAction } from "@/features/orders/actions/retry-payment.action"
import { messages } from "@/i18n/messages"
import { prisma } from "@/lib/db/prisma"
import { signOrderCookie } from "@/lib/orders/order-cookie-signature"
import { server } from "../mocks/server"

// Cookie wydane przez serwer przy składaniu zamówienia: podpisane i ważne jeszcze godzinę.
function issued(orderNumber: string): string {
  return signOrderCookie(
    orderNumber,
    Math.floor(Date.now() / 1000) + 3600,
    process.env.AUTH_SECRET!,
  )
}

const OWNER_EMAIL = "payment-page-owner@desk-gear.test"
const ORDER_EMAIL = "payment-page-order@desk-gear.test"
const PRODUCT_SLUG = "payment-page-product"
const NUMBERS = {
  pending: "DG-9002-0001",
  paid: "DG-9002-0002",
  cancelled: "DG-9002-0003",
  foreign: "DG-9002-0004",
  english: "DG-9002-0005",
  unknown: "DG-9002-9999",
}
const ATTRS = { categoryType: "keyboard", layout: "TKL", switch: "Brown", color: "Czarny" }
const ADDRESS = {
  fullName: "Jan Kowalski",
  line1: "ul. Testowa 1",
  city: "Warszawa",
  postalCode: "00-001",
  country: "Polska",
}

// Komponenty klienckie strony używają useTranslations: w aplikacji kontekst daje provider z layoutu, tu go podajemy.
function withIntl(element: ReactNode) {
  type ProviderProps = ComponentProps<typeof NextIntlClientProvider>
  const props: Omit<ProviderProps, "children"> = {
    locale: "pl",
    timeZone: "Europe/Warsaw",
    messages: messages as never,
  }
  return createElement(NextIntlClientProvider, props as ProviderProps, element)
}

const userIds = { owner: "" }
let variantId = ""

async function purgeTestData() {
  await prisma.order.deleteMany({ where: { orderNumber: { in: Object.values(NUMBERS) } } })
  await prisma.user.deleteMany({ where: { email: OWNER_EMAIL } })
  await prisma.product.deleteMany({ where: { slug: PRODUCT_SLUG } })
}

async function createOrder(
  orderNumber: string,
  status: "PENDING" | "PAID" | "CANCELLED",
  userId: string | null,
  locale: "pl" | "en" = "pl",
) {
  await prisma.order.create({
    data: {
      orderNumber,
      userId,
      email: ORDER_EMAIL,
      status,
      locale,
      subtotal: "44.98",
      shipping: "0.00",
      total: "44.98",
      shippingMethod: "COURIER",
      shippingAddress: ADDRESS,
      items: {
        create: [
          {
            variantId,
            quantity: 2,
            unitPrice: "19.99",
            productNameSnapshot: "Klawiatura ze snapshotu",
            variantAttributesSnapshot: ATTRS,
          },
          {
            variantId,
            quantity: 1,
            unitPrice: "5.00",
            productNameSnapshot: "Podkładka ze snapshotu",
            variantAttributesSnapshot: ATTRS,
          },
        ],
      },
    },
  })
}

beforeAll(async () => {
  await purgeTestData()
  const owner = await prisma.user.create({
    data: { email: OWNER_EMAIL, passwordHash: "test-not-a-real-hash", role: "CUSTOMER" },
  })
  userIds.owner = owner.id
  const category = await prisma.category.findFirstOrThrow()
  const product = await prisma.product.create({
    data: {
      slug: PRODUCT_SLUG,
      name: "Produkt bieżący",
      description: "Opis.",
      categoryId: category.id,
      variants: {
        create: [{ sku: "PP-A", attributes: ATTRS, priceGross: "99.00", stockQuantity: 10 }],
      },
    },
    include: { variants: true },
  })
  variantId = product.variants[0]!.id
  await createOrder(NUMBERS.pending, "PENDING", null)
  await createOrder(NUMBERS.paid, "PAID", null)
  await createOrder(NUMBERS.cancelled, "CANCELLED", null)
  await createOrder(NUMBERS.foreign, "PENDING", userIds.owner)
  await createOrder(NUMBERS.english, "PENDING", null, "en")
})

beforeEach(async () => {
  session.userId = null
  cookieJar.value = undefined
  for (const key of Object.keys(envOverrides)) delete envOverrides[key]
  captureException.mockClear()
  await prisma.order.updateMany({
    where: { orderNumber: { in: Object.values(NUMBERS) } },
    data: { stripeCheckoutSessionId: null },
  })
})

afterAll(async () => {
  await purgeTestData()
  await prisma.$disconnect()
})

async function renderPage(orderNumber: string, searchParams: Record<string, string> = {}) {
  const element = await PaymentPage({
    params: Promise.resolve({ orderNumber }),
    searchParams: Promise.resolve(searchParams),
  })
  return renderToStaticMarkup(withIntl(element))
}

// Tekst widoczny na stronie: bez znaczników, spacje twarde jako zwykłe, białe znaki zwinięte.
function textOf(markup: string) {
  return markup
    .replace(/<[^>]+>/g, " ")
    .replace(/[  ]/g, " ")
    .replace(/\s+/g, " ")
}

async function notFoundDigest() {
  try {
    notFound()
  } catch (caught) {
    return (caught as { digest: string }).digest
  }
}

describe("strona płatności /checkout/[orderNumber]/payment", () => {
  it("zamówienie PENDING pokazuje numer, pozycje ze snapshotów, razem, komunikat i przycisk „Zapłać ponownie”", async () => {
    cookieJar.value = issued(NUMBERS.pending)
    const markup = await renderPage(NUMBERS.pending)
    const text = textOf(markup)

    expect(text).toContain(NUMBERS.pending)
    expect(text).toContain("Płatność nie została dokończona")
    expect(text).toContain("Klawiatura ze snapshotu")
    expect(text).toContain("Ilość: 2")
    expect(text).toContain("19,99 zł")
    expect(text).toContain("Podkładka ze snapshotu")
    expect(text).toContain("5,00 zł")
    expect(text).not.toContain("Produkt bieżący")
    expect(text).toContain("44,98 zł")
    expect(markup).toMatch(/<button[^>]*>Zapłać ponownie<\/button>/)
    expect(text).not.toContain("Nie udało się połączyć z płatnością")
  })

  it("zamówienie PENDING z flagą problemu płatności pokazuje komunikat o problemie nad przyciskiem „Zapłać ponownie”, a CANCELLED i PAID go nie pokazują", async () => {
    cookieJar.value = issued(NUMBERS.pending)
    const markup = await renderPage(NUMBERS.pending, { paymentProblem: "1" })

    expect(textOf(markup)).toContain("Nie udało się połączyć z płatnością")
    expect(markup).toMatch(/<button[^>]*>Zapłać ponownie<\/button>/)
    expect(markup.indexOf("Nie udało się połączyć")).toBeLessThan(markup.indexOf("Zapłać ponownie"))

    cookieJar.value = issued(NUMBERS.cancelled)
    expect(textOf(await renderPage(NUMBERS.cancelled, { paymentProblem: "1" }))).not.toContain(
      "Nie udało się połączyć z płatnością",
    )
  })

  it("zamówienie PAID przekierowuje na stronę podziękowania", async () => {
    cookieJar.value = issued(NUMBERS.paid)
    await expect(renderPage(NUMBERS.paid)).rejects.toMatchObject({
      digest: expect.stringContaining(`/checkout/${NUMBERS.paid}/thank-you`),
    })
  })

  it("zamówienie CANCELLED pokazuje komunikat o anulowaniu i link do sklepu, bez przycisku płatności", async () => {
    cookieJar.value = issued(NUMBERS.cancelled)
    const markup = await renderPage(NUMBERS.cancelled)

    expect(textOf(markup)).toContain("Zamówienie zostało anulowane")
    expect(markup).toMatch(/<a[^>]*href="\/products"[^>]*>[^<]+<\/a>/)
    expect(markup).not.toContain("Zapłać ponownie")
  })

  it("odpowiada 404 tym, którzy nie mogą zobaczyć zamówienia: nieznany numer, cudze zamówienie, gość bez cookie, cookie z innym numerem", async () => {
    const expected = { digest: await notFoundDigest() }

    session.userId = userIds.owner
    await expect(renderPage(NUMBERS.unknown)).rejects.toMatchObject(expected)
    // Zalogowany otwiera zamówienie gościa.
    await expect(renderPage(NUMBERS.pending)).rejects.toMatchObject(expected)

    session.userId = null
    await expect(renderPage(NUMBERS.pending)).rejects.toMatchObject(expected)
    cookieJar.value = issued(NUMBERS.foreign)
    await expect(renderPage(NUMBERS.pending)).rejects.toMatchObject(expected)

    // Zalogowany właściciel widzi własne zamówienie.
    session.userId = userIds.owner
    expect(textOf(await renderPage(NUMBERS.foreign))).toContain(NUMBERS.foreign)
  })
})

const STRIPE_SESSIONS_URL = "https://api.stripe.com/v1/checkout/sessions"

async function sessionIdOf(orderNumber: string) {
  const order = await prisma.order.findUniqueOrThrow({ where: { orderNumber } })
  return order.stripeCheckoutSessionId
}

describe("retryPaymentAction", () => {
  it("dla zamówienia PENDING widza tworzy nową sesję Stripe, nadpisuje zapisane id sesji i zwraca URL; dla pozostałych nie tworzy sesji i nie rusza id", async () => {
    envOverrides.STRIPE_SECRET_KEY = "sk_test_msw"
    const sent: URLSearchParams[] = []
    server.use(
      http.post(STRIPE_SESSIONS_URL, async ({ request }) => {
        sent.push(new URLSearchParams(await request.text()))
        return HttpResponse.json({
          id: "cs_test_retry_new",
          object: "checkout.session",
          url: "https://checkout.stripe.com/c/pay/cs_test_retry_new",
        })
      }),
    )
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {})
    await prisma.order.updateMany({
      where: { orderNumber: { in: Object.values(NUMBERS) } },
      data: { stripeCheckoutSessionId: "cs_test_old" },
    })

    // Nie-PENDING widza: błąd biznesowy, żadnej sesji.
    cookieJar.value = issued(NUMBERS.paid)
    expect(await retryPaymentAction(NUMBERS.paid)).toMatchObject({
      status: "error",
      error: { type: "business" },
    })
    cookieJar.value = issued(NUMBERS.cancelled)
    expect(await retryPaymentAction(NUMBERS.cancelled)).toMatchObject({
      status: "error",
      error: { type: "business" },
    })
    // Zamówienie, którego widz nie może zobaczyć (gość bez cookie, cookie z innym numerem, zalogowany na cudzym):
    // ten sam notFound() 404 co strona płatności, bez zgłoszenia do Sentry.
    const notFound = { digest: await notFoundDigest() }
    cookieJar.value = undefined
    await expect(retryPaymentAction(NUMBERS.pending)).rejects.toMatchObject(notFound)
    cookieJar.value = issued(NUMBERS.foreign)
    await expect(retryPaymentAction(NUMBERS.pending)).rejects.toMatchObject(notFound)
    cookieJar.value = undefined
    session.userId = userIds.owner
    await expect(retryPaymentAction(NUMBERS.pending)).rejects.toMatchObject(notFound)
    expect(captureException).not.toHaveBeenCalled()
    expect(sent).toHaveLength(0)
    for (const number of [NUMBERS.paid, NUMBERS.cancelled, NUMBERS.pending, NUMBERS.foreign]) {
      expect(await sessionIdOf(number)).toBe("cs_test_old")
    }

    // PENDING widza (gość z cookie): nowa sesja, nadpisane id, URL ze Stripe.
    session.userId = null
    cookieJar.value = issued(NUMBERS.pending)
    const result = await retryPaymentAction(NUMBERS.pending)
    errorSpy.mockRestore()

    expect(result).toEqual({
      status: "success",
      data: "https://checkout.stripe.com/c/pay/cs_test_retry_new",
    })
    expect(sent).toHaveLength(1)
    const order = await prisma.order.findUniqueOrThrow({ where: { orderNumber: NUMBERS.pending } })
    expect(order.stripeCheckoutSessionId).toBe("cs_test_retry_new")
    expect(sent[0]!.get("client_reference_id")).toBe(order.id)
    expect(sent[0]!.get("locale")).toBe("pl")
    expect(sent[0]!.get("line_items[0][price_data][product_data][name]")).toContain("Kolor: Czarny")
    expect(
      [0, 1].map((index) => sent[0]!.get(`line_items[${index}][price_data][unit_amount]`)).sort(),
    ).toEqual(["1999", "500"])

    // Zalogowany właściciel ponawia własne zamówienie.
    cookieJar.value = undefined
    session.userId = userIds.owner
    expect((await retryPaymentAction(NUMBERS.foreign)).status).toBe("success")
    expect(await sessionIdOf(NUMBERS.foreign)).toBe("cs_test_retry_new")
    expect(sent).toHaveLength(2)
  })

  it("ponowna płatność zamówienia w „en” dostaje locale „en” i angielskie etykiety atrybutów mimo polskiego języka żądania, a nazwy zostają ze snapshotu", async () => {
    envOverrides.STRIPE_SECRET_KEY = "sk_test_msw"
    let sent: URLSearchParams | undefined
    server.use(
      http.post(STRIPE_SESSIONS_URL, async ({ request }) => {
        sent = new URLSearchParams(await request.text())
        return HttpResponse.json({
          id: "cs_test_retry_en",
          object: "checkout.session",
          url: "https://checkout.stripe.com/c/pay/cs_test_retry_en",
        })
      }),
    )
    cookieJar.value = issued(NUMBERS.english)

    const result = await retryPaymentAction(NUMBERS.english)

    expect(result).toEqual({
      status: "success",
      data: "https://checkout.stripe.com/c/pay/cs_test_retry_en",
    })
    expect(sent!.get("locale")).toBe("en")
    const names = [0, 1].map((index) =>
      sent!.get(`line_items[${index}][price_data][product_data][name]`),
    )
    expect(names.sort()).toEqual([
      "Klawiatura ze snapshotu (Colour: Czarny · Layout: TKL · Switch: Brown)",
      "Podkładka ze snapshotu (Colour: Czarny · Layout: TKL · Switch: Brown)",
    ])
  })

  it("gdy Stripe odrzuca żądanie, zwraca błąd serwera z traceId i zostawia id sesji bez zmian", async () => {
    envOverrides.STRIPE_SECRET_KEY = "sk_test_msw"
    server.use(
      http.post(STRIPE_SESSIONS_URL, () =>
        HttpResponse.json(
          { error: { type: "api_error", message: "Stripe is down" } },
          { status: 500 },
        ),
      ),
    )
    await prisma.order.update({
      where: { orderNumber: NUMBERS.pending },
      data: { stripeCheckoutSessionId: "cs_test_old" },
    })
    cookieJar.value = issued(NUMBERS.pending)
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {})

    const result = await retryPaymentAction(NUMBERS.pending)

    errorSpy.mockRestore()
    expect(result).toEqual({
      status: "error",
      error: { type: "server", message: "errors.unexpected", traceId: expect.any(String) },
    })
    expect(captureException).toHaveBeenCalledTimes(1)
    expect(await sessionIdOf(NUMBERS.pending)).toBe("cs_test_old")
  })

  it("gdy zamówienie zostaje anulowane w trakcie tworzenia sesji, nie zwraca adresu Stripe i nie zapisuje id sesji", async () => {
    envOverrides.STRIPE_SECRET_KEY = "sk_test_msw"
    server.use(
      http.post(STRIPE_SESSIONS_URL, async () => {
        await prisma.order.update({
          where: { orderNumber: NUMBERS.pending },
          data: { status: "CANCELLED" },
        })
        return HttpResponse.json({
          id: "cs_test_race",
          object: "checkout.session",
          url: "https://checkout.stripe.com/c/pay/cs_test_race",
        })
      }),
    )
    await prisma.order.update({
      where: { orderNumber: NUMBERS.pending },
      data: { stripeCheckoutSessionId: "cs_test_old" },
    })
    cookieJar.value = issued(NUMBERS.pending)

    try {
      const result = await retryPaymentAction(NUMBERS.pending)

      expect(result).toMatchObject({
        status: "error",
        error: { type: "business", message: "errors.ORDER_INVALID_STATUS_TRANSITION" },
      })
      expect(await sessionIdOf(NUMBERS.pending)).toBe("cs_test_old")
    } finally {
      await prisma.order.update({
        where: { orderNumber: NUMBERS.pending },
        data: { status: "PENDING" },
      })
    }
  })
})
