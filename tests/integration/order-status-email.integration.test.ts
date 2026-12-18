import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

// Realna baza (Prisma → DATABASE_URL): zamówienie zapisane wprost przez Prismę, odczyt po id przez prawdziwe
// `sendOrderStatusEmail`. Resend jest obcy, więc odpowiada MSW (tests/mocks/handlers.ts).
// Gałęzie logiki (gość, brak zamówienia, brak konfiguracji Resend, porażka wysyłki) dowodzi test
// jednostkowy features/orders/services/order-status-email.service.test.ts.
// env.ts waliduje process.env raz, przy imporcie — test włącza Resend i ustala AUTH_URL,
// więc nakładamy na prawdziwy env nadpisania (bazę i resztę zostawiamy realne).
const envOverrides = vi.hoisted(() => ({}) as Record<string, string | undefined>)
vi.mock("@/env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/env")>()
  const env = new Proxy(actual.env, {
    get: (target, key: string) => (key in envOverrides ? envOverrides[key] : target[key as never]),
  })
  return { env }
})

// reportError to granica do Sentry: w teście nic nie trafia do prawdziwego Sentry.
vi.mock("@/lib/observability/report-error", () => ({ reportError: vi.fn(async () => {}) }))

import { sendOrderStatusEmail } from "@/features/orders/services/order-status-email.service"
import { prisma } from "@/lib/db/prisma"
import { server } from "../mocks/server"

const ACCOUNT_EMAIL = "order-status-email-account@desk-gear.test"
const ORDER_EMAIL = "order-status-email-order@desk-gear.test"
const PRODUCT_SLUG = "order-status-email-product"
const ACCOUNT_ORDER_NUMBER = "DG-9004-0001"
const AUTH_URL = "https://deskgear.test"
const EMAIL_FROM = "Desk Gear <onboarding@resend.dev>"
const RESEND_URL = "https://api.resend.com/emails"

const ADDRESS = {
  fullName: "Jan Kowalski",
  line1: "ul. Testowa 1",
  city: "Warszawa",
  postalCode: "00-001",
  country: "Polska",
}
const COMPANY_ADDRESS = {
  fullName: "Acme Sp. z o.o.",
  line1: "ul. Firmowa 5",
  city: "Gdańsk",
  postalCode: "80-001",
  country: "Polska",
}

const ENGLISH_ORDER_NUMBER = "DG-9004-0002"

let accountOrderId: string
let englishOrderId: string

async function purgeTestData() {
  await prisma.order.deleteMany({ where: { email: ORDER_EMAIL } })
  await prisma.product.deleteMany({ where: { slug: PRODUCT_SLUG } })
  await prisma.user.deleteMany({ where: { email: ACCOUNT_EMAIL } })
}

beforeAll(async () => {
  await purgeTestData()
  const category = await prisma.category.findFirstOrThrow()
  // Konto ma dziś inny adres niż zapisany w zamówieniu (R7).
  const user = await prisma.user.create({
    data: { email: ACCOUNT_EMAIL, passwordHash: "test-not-a-real-hash" },
  })
  const product = await prisma.product.create({
    data: {
      slug: PRODUCT_SLUG,
      name: "Produkt do maila",
      description: "Opis.",
      categoryId: category.id,
      variants: {
        create: [
          {
            sku: "OSE-A",
            attributes: { categoryType: "keyboard", layout: "TKL", switch: "Brown" },
            priceGross: "124.50",
            stockQuantity: 10,
          },
        ],
      },
    },
    include: { variants: true },
  })
  const accountOrder = await prisma.order.create({
    data: {
      orderNumber: ACCOUNT_ORDER_NUMBER,
      userId: user.id,
      email: ORDER_EMAIL,
      status: "SHIPPED",
      subtotal: "249.00",
      shipping: "0.00",
      total: "249.00",
      shippingMethod: "COURIER",
      shippingAddress: ADDRESS,
      billingAddress: COMPANY_ADDRESS,
      invoiceRequired: true,
      vatId: "1234563218",
      items: {
        create: [
          {
            variantId: product.variants[0]!.id,
            quantity: 2,
            unitPrice: "124.50",
            productNameSnapshot: "Klawiatura ze snapshotu",
            variantAttributesSnapshot: { categoryType: "keyboard", layout: "TKL", switch: "Brown" },
          },
        ],
      },
    },
  })
  accountOrderId = accountOrder.id
  const englishOrder = await prisma.order.create({
    data: {
      orderNumber: ENGLISH_ORDER_NUMBER,
      userId: null,
      email: ORDER_EMAIL,
      status: "SHIPPED",
      locale: "en",
      subtotal: "249.00",
      shipping: "0.00",
      total: "249.00",
      shippingMethod: "COURIER",
      shippingAddress: ADDRESS,
      invoiceRequired: false,
      items: {
        create: [
          {
            variantId: product.variants[0]!.id,
            quantity: 2,
            unitPrice: "124.50",
            productNameSnapshot: "Klawiatura ze snapshotu",
            variantAttributesSnapshot: { categoryType: "keyboard", layout: "TKL", switch: "Brown" },
          },
        ],
      },
    },
  })
  englishOrderId = englishOrder.id
})

afterAll(async () => {
  await purgeTestData()
  await prisma.$disconnect()
})

// Żądania do Resend złapane przez domyślny handler MSW.
let resendRequests: Request[] = []

beforeEach(() => {
  envOverrides.AUTH_URL = AUTH_URL
  envOverrides.RESEND_API_KEY = "re_test_key"
  envOverrides.EMAIL_FROM = EMAIL_FROM
  resendRequests = []
  server.events.on("request:match", ({ request }) => {
    if (request.url === RESEND_URL) resendRequests.push(request.clone())
  })
})

afterEach(() => {
  server.events.removeAllListeners()
})

describe("sendOrderStatusEmail", () => {
  it("dla zamówienia z kontem wysyła mail o wysyłce na adres z zamówienia, bez cen i faktury, z przyciskiem", async () => {
    await sendOrderStatusEmail(accountOrderId, "SHIPPED")

    expect(resendRequests).toHaveLength(1)
    const body: { to: string | string[]; subject: string; html: string } =
      await resendRequests[0]!.json()
    expect([body.to].flat()).toEqual([ORDER_EMAIL])
    expect(body.subject).toBe(`Zamówienie ${ACCOUNT_ORDER_NUMBER} zostało wysłane`)
    const html = body.html
    const inOrder = [
      `Twoje zamówienie ${ACCOUNT_ORDER_NUMBER} jest w drodze`,
      "Twoje zamówienie jest w drodze",
      "Przekazaliśmy Twoje zamówienie kurierowi. Wkrótce dotrze na adres podany poniżej.",
      `Numer zamówienia: ${ACCOUNT_ORDER_NUMBER}`,
      "Zamówione produkty",
      "Klawiatura ze snapshotu",
      "Układ: TKL · Przełącznik: Brown",
      "Ilość: 2",
      "Adres dostawy",
      "ul. Testowa 1",
      "00-001 Warszawa",
      "Zobacz zamówienie",
    ]
    const positions = inOrder.map((text) => html.indexOf(text))
    expect(
      positions.filter((position) => position === -1).length,
      JSON.stringify(inOrder.filter((_, i) => positions[i] === -1)),
    ).toBe(0)
    expect(positions).toEqual([...positions].sort((a, b) => a - b))
    expect(html).toContain(`href="${AUTH_URL}/account/orders/${ACCOUNT_ORDER_NUMBER}"`)
    expect(html).not.toMatch(/zł/)
    expect(html).not.toContain("Razem")
    expect(html).not.toContain("Faktura")
    expect(html).not.toContain("NIP")
    expect(html).not.toContain("Acme")
    expect(html).not.toContain("<img")
  })

  it("dla zamówienia zapisanego w „en” czyta język z bazy i wysyła mail o wysyłce po angielsku", async () => {
    await sendOrderStatusEmail(englishOrderId, "SHIPPED")

    expect(resendRequests).toHaveLength(1)
    const body: { subject: string; html: string } = await resendRequests[0]!.json()
    expect(body.subject).toBe(`Order ${ENGLISH_ORDER_NUMBER} has been shipped`)
    expect(body.html).toContain('lang="en"')
    expect(body.html).toContain("Your order is on its way")
    expect(body.html).toContain("Layout: TKL")
    expect(body.html).toContain("Poland")
    expect(body.html).not.toContain("Polska")
  })
})
