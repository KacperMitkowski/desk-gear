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

// Realna baza (Prisma → DATABASE_URL): zamówienia zapisane wprost przez Prismę, odczyt przez prawdziwe
// `sendOrderConfirmation`. Resend jest obcy, więc odpowiada MSW (tests/mocks/handlers.ts).
// env.ts waliduje process.env raz, przy imporcie — testy przełączają RESEND_API_KEY, EMAIL_FROM, AUTH_URL
// i NODE_ENV, więc nakładamy na prawdziwy env mutowalne nadpisania (bazę i resztę zostawiamy realne).
const envOverrides = vi.hoisted(() => ({}) as Record<string, string | undefined>)
vi.mock("@/env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/env")>()
  const env = new Proxy(actual.env, {
    get: (target, key: string) => (key in envOverrides ? envOverrides[key] : target[key as never]),
  })
  return { env }
})

// sendOrderConfirmation zgłasza porażki przez reportError, który czyta sesję; prawdziwy Auth.js
// nie ładuje się w Vitest (next/server), a sesja nie ma tu znaczenia.
vi.mock("@/lib/auth/auth", () => ({ auth: vi.fn(async () => null) }))

import { getInvoicePdf } from "@/features/orders/services/invoice.service"
import { sendOrderConfirmation } from "@/features/orders/services/order-confirmation.service"
import { prisma } from "@/lib/db/prisma"
import { server } from "../mocks/server"

const USER_EMAIL = "order-confirmation-user@desk-gear.test"
const GUEST_EMAIL = "order-confirmation-guest@desk-gear.test"
const ENGLISH_EMAIL = "order-confirmation-english@desk-gear.test"
const PRODUCT_SLUG = "order-confirmation-product"
const ACCOUNT_ORDER_NUMBER = "DG-9003-0001"
const GUEST_ORDER_NUMBER = "DG-9003-0002"
const ENGLISH_ORDER_NUMBER = "DG-9003-0003"
const ENGLISH_INVOICE_ORDER_NUMBER = "DG-9003-0004"
const UNKNOWN_ORDER_NUMBER = "DG-9003-9999"
const INVOICE_NUMBER = "FV/1999/9401"
const ENGLISH_INVOICE_NUMBER = "FV/1999/9402"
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
  line2: "lok. 3",
  city: "Gdańsk",
  postalCode: "80-001",
  country: "Polska",
}

let userId: string

async function purgeTestData() {
  await prisma.order.deleteMany({
    where: { email: { in: [USER_EMAIL, GUEST_EMAIL, ENGLISH_EMAIL] } },
  })
  await prisma.product.deleteMany({ where: { slug: PRODUCT_SLUG } })
  await prisma.user.deleteMany({ where: { email: USER_EMAIL } })
}

beforeAll(async () => {
  await purgeTestData()
  const category = await prisma.category.findFirstOrThrow()
  const user = await prisma.user.create({
    data: { email: USER_EMAIL, passwordHash: "test-not-a-real-hash" },
  })
  userId = user.id
  const product = await prisma.product.create({
    data: {
      slug: PRODUCT_SLUG,
      name: "Produkt do maila",
      description: "Opis.",
      categoryId: category.id,
      variants: {
        create: [
          {
            sku: "OCF-A",
            attributes: { categoryType: "keyboard", layout: "TKL", switch: "Brown" },
            priceGross: "124.50",
            stockQuantity: 10,
          },
        ],
      },
    },
    include: { variants: true },
  })
  const variantId = product.variants[0]!.id
  const items = {
    create: [
      {
        variantId,
        quantity: 2,
        unitPrice: "124.50",
        productNameSnapshot: "Klawiatura ze snapshotu",
        variantAttributesSnapshot: { categoryType: "keyboard", layout: "TKL", switch: "Brown" },
      },
    ],
  }
  await prisma.order.create({
    data: {
      orderNumber: ACCOUNT_ORDER_NUMBER,
      userId,
      email: USER_EMAIL,
      status: "PAID",
      createdAt: new Date("2026-07-01T10:05:00Z"),
      subtotal: "249.00",
      shipping: "0.00",
      total: "249.00",
      shippingMethod: "COURIER",
      shippingAddress: ADDRESS,
      billingAddress: COMPANY_ADDRESS,
      invoiceRequired: true,
      vatId: "1234563218",
      items,
      // Faktura poza sekwencją numerów (rok 1999), żeby nie zderzyć się z fakturami wystawionymi przez changeStatus.
      invoice: {
        create: {
          number: INVOICE_NUMBER,
          issuedAt: new Date("2026-07-01T10:05:00Z"),
          saleDate: new Date("2026-07-01T00:00:00Z"),
        },
      },
    },
  })
  await prisma.order.create({
    data: {
      orderNumber: GUEST_ORDER_NUMBER,
      userId: null,
      email: GUEST_EMAIL,
      status: "PAID",
      createdAt: new Date("2026-07-01T10:05:00Z"),
      subtotal: "249.00",
      shipping: "0.00",
      total: "249.00",
      shippingMethod: "COURIER",
      shippingAddress: ADDRESS,
      invoiceRequired: false,
      items,
    },
  })
  // Zamówienie w „en” z fakturą: załącznik ma nazwę po angielsku i bajty faktury w „en”.
  await prisma.order.create({
    data: {
      orderNumber: ENGLISH_INVOICE_ORDER_NUMBER,
      userId: null,
      email: ENGLISH_EMAIL,
      status: "PAID",
      locale: "en",
      createdAt: new Date("2026-07-01T10:05:00Z"),
      subtotal: "249.00",
      shipping: "0.00",
      total: "249.00",
      shippingMethod: "COURIER",
      shippingAddress: ADDRESS,
      billingAddress: COMPANY_ADDRESS,
      invoiceRequired: true,
      vatId: "1234563218",
      items,
      invoice: {
        create: {
          number: ENGLISH_INVOICE_NUMBER,
          issuedAt: new Date("2026-07-01T10:05:00Z"),
          saleDate: new Date("2026-07-01T00:00:00Z"),
        },
      },
    },
  })
  // Zamówienie złożone w „en”: z bazy do maila ma dojść zapisany język.
  await prisma.order.create({
    data: {
      orderNumber: ENGLISH_ORDER_NUMBER,
      userId: null,
      email: ENGLISH_EMAIL,
      status: "PAID",
      locale: "en",
      createdAt: new Date("2026-07-01T10:05:00Z"),
      subtotal: "249.00",
      shipping: "0.00",
      total: "249.00",
      shippingMethod: "COURIER",
      shippingAddress: ADDRESS,
      invoiceRequired: false,
      items,
    },
  })
})

afterAll(async () => {
  await purgeTestData()
  await prisma.$disconnect()
})

// Żądania do Resend złapane przez domyślny handler MSW.
let resendRequests: Request[] = []
let consoleInfo: MockInstance<typeof console.info>
let consoleError: MockInstance<typeof console.error>

beforeEach(() => {
  for (const key of Object.keys(envOverrides)) delete envOverrides[key]
  envOverrides.AUTH_URL = AUTH_URL
  resendRequests = []
  server.events.on("request:match", ({ request }) => {
    if (request.url === RESEND_URL) resendRequests.push(request.clone())
  })
  consoleInfo = vi.spyOn(console, "info").mockImplementation(() => {})
  consoleError = vi.spyOn(console, "error").mockImplementation(() => {})
})

afterEach(() => {
  server.events.removeAllListeners()
  vi.restoreAllMocks()
})

function enableResend() {
  envOverrides.RESEND_API_KEY = "re_test_key"
  envOverrides.EMAIL_FROM = EMAIL_FROM
}

async function sentBody(): Promise<{
  to: string | string[]
  subject: string
  html: string
  attachments?: { filename: string; content: string }[]
}> {
  expect(resendRequests).toHaveLength(1)
  return resendRequests[0]!.json()
}

// Kwoty z formatMoney: spacja przed „zł” jest twarda (U+00A0).
const nbsp = (text: string) => text.replace(/ zł/g, " zł")

describe("sendOrderConfirmation", () => {
  it("dla zamówienia z kontem i fakturą wysyła jeden mail z pełną treścią i linkiem do zamówienia", async () => {
    enableResend()

    await sendOrderConfirmation(ACCOUNT_ORDER_NUMBER)

    const body = await sentBody()
    expect([body.to].flat()).toEqual([USER_EMAIL])
    expect(body.subject).toBe(`Potwierdzenie zamówienia ${ACCOUNT_ORDER_NUMBER}`)
    const html = body.html
    const inOrder = [
      "Dziękujemy za zamówienie",
      `W załączniku przesyłamy fakturę VAT nr ${INVOICE_NUMBER}.`,
      `Numer zamówienia: ${ACCOUNT_ORDER_NUMBER}`,
      "Data złożenia: 01.07.2026, 12:05",
      "Klawiatura ze snapshotu",
      "Układ: TKL · Przełącznik: Brown",
      "Ilość: 2",
      nbsp("Cena: 124,50 zł / szt."),
      nbsp("Wartość: 249,00 zł"),
      nbsp("Produkty 249,00 zł"),
      nbsp("Kurier 0,00 zł"),
      nbsp("Razem 249,00 zł"),
      "Adres dostawy",
      "ul. Testowa 1",
      "00-001 Warszawa",
      "Faktura",
      "NIP: 1234563218",
      "Acme Sp. z o.o.",
      "80-001 Gdańsk",
      "Zobacz zamówienie",
    ]
    const positions = inOrder.map((text) => html.indexOf(text))
    expect(
      positions.filter((position) => position === -1).length,
      JSON.stringify(inOrder.filter((_, i) => positions[i] === -1)),
    ).toBe(0)
    expect(positions).toEqual([...positions].sort((a, b) => a - b))
    expect(html).toContain(`href="${AUTH_URL}/account/orders/${ACCOUNT_ORDER_NUMBER}"`)
    expect(html).not.toContain("<img")

    // Załącznik: PDF faktury pod nazwą z jej numeru, bajt w bajt jak PDF do pobrania.
    const download = await getInvoicePdf(ACCOUNT_ORDER_NUMBER, { kind: "admin" })
    expect(download).not.toBeNull()
    expect(body.attachments).toHaveLength(1)
    expect(body.attachments![0]!.filename).toBe("faktura-FV-1999-9401.pdf")
    expect(Buffer.from(body.attachments![0]!.content, "base64").equals(download!.content)).toBe(
      true,
    )
  })

  it("dla zamówienia gościa bez faktury wysyła mail bez bloku faktury i bez linku do zamówienia", async () => {
    enableResend()

    await sendOrderConfirmation(GUEST_ORDER_NUMBER)

    const body = await sentBody()
    expect([body.to].flat()).toEqual([GUEST_EMAIL])
    expect(body.html).toContain("Dziękujemy za zamówienie")
    expect(body.html).not.toContain("Faktura")
    expect(body.html).not.toContain("NIP")
    expect(body.html).not.toContain("Zobacz zamówienie")
    expect(body.html).not.toContain("/account/orders")
    expect(body.html).not.toContain("W załączniku")
    expect(body.attachments ?? []).toHaveLength(0)
  })

  it("dla zamówienia zapisanego w „en” czyta język z bazy i wysyła mail po angielsku", async () => {
    enableResend()

    await sendOrderConfirmation(ENGLISH_ORDER_NUMBER)

    const body = await sentBody()
    expect(body.subject).toBe(`Order confirmation ${ENGLISH_ORDER_NUMBER}`)
    expect(body.html).toContain(`lang="en"`)
  })

  it("dla zamówienia w „en” z fakturą załącza ją pod angielską nazwą, bajt w bajt jak fakturę do pobrania", async () => {
    enableResend()

    await sendOrderConfirmation(ENGLISH_INVOICE_ORDER_NUMBER)

    const body = await sentBody()
    const download = await getInvoicePdf(ENGLISH_INVOICE_ORDER_NUMBER, { kind: "admin" })
    expect(download).not.toBeNull()
    expect(download!.fileName).toBe("invoice-FV-1999-9402.pdf")
    expect(body.attachments).toHaveLength(1)
    expect(body.attachments![0]!.filename).toBe("invoice-FV-1999-9402.pdf")
    expect(Buffer.from(body.attachments![0]!.content, "base64").equals(download!.content)).toBe(
      true,
    )
    expect(download!.content.toString("latin1")).toContain("/Lang (en-GB)")
  })

  it("dla nieznanego numeru nie woła Resend i loguje błąd z numerem zamówienia", async () => {
    enableResend()

    await sendOrderConfirmation(UNKNOWN_ORDER_NUMBER)

    expect(resendRequests).toHaveLength(0)
    const logged = consoleError.mock.calls.flat().map(String).join("\n")
    expect(logged).toContain("[order-confirmation]")
    expect(logged).toContain(UNKNOWN_ORDER_NUMBER)
  })

  it("bez konfiguracji Resend nie woła Resend, poza produkcją loguje numer i adresata, na produkcji nie", async () => {
    envOverrides.RESEND_API_KEY = undefined
    envOverrides.EMAIL_FROM = undefined
    envOverrides.NODE_ENV = "development"

    await sendOrderConfirmation(GUEST_ORDER_NUMBER)

    expect(resendRequests).toHaveLength(0)
    const logged = consoleInfo.mock.calls.flat().map(String).join("\n")
    expect(logged).toContain("[order-confirmation]")
    expect(logged).toContain(GUEST_ORDER_NUMBER)
    expect(logged).toContain(GUEST_EMAIL)

    consoleInfo.mockClear()
    envOverrides.NODE_ENV = "production"
    await sendOrderConfirmation(GUEST_ORDER_NUMBER)
    expect(resendRequests).toHaveLength(0)
    expect(consoleInfo).not.toHaveBeenCalled()
  })

  it("gdy Resend odpowiada 500, kończy się bez wyjątku i loguje błąd wysyłki", async () => {
    enableResend()
    server.use(
      http.post(RESEND_URL, () =>
        HttpResponse.json({ name: "application_error", message: "boom" }, { status: 500 }),
      ),
    )

    await expect(sendOrderConfirmation(GUEST_ORDER_NUMBER)).resolves.toBeUndefined()

    expect(consoleError).toHaveBeenCalledWith("[order-confirmation] Nie udało się wysłać maila", {
      orderNumber: GUEST_ORDER_NUMBER,
      error: expect.any(Error),
    })
  })
})
