import { renderToStaticMarkup } from "react-dom/server"
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

// Realna baza (Prisma → DATABASE_URL), bez mockowania Prismy. Sesja (auth) i cookies są mockowane
// jak w checkout-thank-you: next/headers nie działa w node-owym Vitest. `notFound()` i `redirect()` są prawdziwe.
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

import { notFound } from "next/navigation"

import PaymentPage from "@/app/checkout/[orderNumber]/payment/page"
import { prisma } from "@/lib/db/prisma"
import { signOrderCookie } from "@/lib/orders/order-cookie-signature"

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
) {
  await prisma.order.create({
    data: {
      orderNumber,
      userId,
      email: ORDER_EMAIL,
      status,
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
})

beforeEach(() => {
  session.userId = null
  cookieJar.value = undefined
})

afterAll(async () => {
  await purgeTestData()
  await prisma.$disconnect()
})

async function renderPage(orderNumber: string) {
  const element = await PaymentPage({ params: Promise.resolve({ orderNumber }) })
  return renderToStaticMarkup(element)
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

    expect(textOf(markup)).toContain(
      "Zamówienie zostało anulowane, bo płatność nie została dokończona",
    )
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
