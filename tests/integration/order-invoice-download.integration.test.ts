import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

// Realna baza (Prisma → DATABASE_URL) i prawdziwy @react-pdf/renderer z fontem z repo. Sesja (auth) i cookies są
// mockowane jak w checkout-thank-you: next/headers nie działa w node-owym Vitest.
const session = vi.hoisted(() => ({
  user: null as { id: string; role: "CUSTOMER" | "ADMIN" } | null,
}))
vi.mock("@/lib/auth/auth", () => ({
  auth: vi.fn(async () => (session.user ? { user: session.user } : null)),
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

// Prawdziwy renderer, ale z podglądem dokumentu, który dostał: w bajtach PDF teksty są w skompresowanych strumieniach
// z glifami, więc treść (teksty, kwoty, daty) sprawdzamy w drzewie dokumentu, a język i nagłówki w bajtach i odpowiedzi.
vi.mock("@react-pdf/renderer", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@react-pdf/renderer")>()
  return { ...actual, renderToBuffer: vi.fn(actual.renderToBuffer) }
})

import { renderToBuffer } from "@react-pdf/renderer"
import { isValidElement, type ReactElement, type ReactNode } from "react"

import { GET } from "@/app/orders/[orderNumber]/invoice/route"
import { prisma } from "@/lib/db/prisma"
import type { OrderStatus } from "@/lib/generated/prisma"
import { signOrderCookie } from "@/lib/orders/order-cookie-signature"

const OWNER_EMAIL = "invoice-download-owner@desk-gear.test"
const OTHER_EMAIL = "invoice-download-other@desk-gear.test"
const ORDER_EMAIL = "invoice-download-order@desk-gear.test"
const ADMIN_ID = "019b2a00-0000-7000-8000-000000000001"
const NUMBERS = {
  owned: "DG-9003-0001",
  foreign: "DG-9003-0002",
  guest: "DG-9003-0003",
  cancelled: "DG-9003-0004",
  withoutInvoice: "DG-9003-0005",
  english: "DG-9003-0006",
  englishGuest: "DG-9003-0007",
  unknown: "DG-9003-9999",
}
// Numery faktur testu: rok spoza sekwencji, żeby nie zderzyć się z fakturami wystawionymi przez changeStatus.
const INVOICE_NUMBERS = {
  owned: "FV/1999/9301",
  foreign: "FV/1999/9302",
  guest: "FV/1999/9303",
  cancelled: "FV/1999/9304",
  english: "FV/1999/9305",
  englishGuest: "FV/1999/9306",
}
const PRODUCT_SLUG = "order-invoice-download-product"
const ADDRESS = {
  fullName: "Jan Kowalski",
  line1: "ul. Testowa 1",
  city: "Warszawa",
  postalCode: "00-001",
  country: "Polska",
}
const BILLING_ADDRESS = {
  fullName: "Zażółć Gęślą Jaźń sp. z o.o.",
  line1: "ul. Fakturowa 5",
  line2: "lok. 7",
  city: "Kraków",
  postalCode: "30-001",
  country: "Polska",
}

const userIds = { owner: "", other: "" }
let variantId = ""

async function purgeTestData() {
  // Faktury znikają razem z zamówieniem (onDelete Cascade).
  await prisma.order.deleteMany({ where: { orderNumber: { in: Object.values(NUMBERS) } } })
  await prisma.product.deleteMany({ where: { slug: PRODUCT_SLUG } })
  await prisma.user.deleteMany({ where: { email: { in: [OWNER_EMAIL, OTHER_EMAIL] } } })
}

async function createOrder(
  orderNumber: string,
  userId: string | null,
  status: OrderStatus,
  invoiceNumber?: string,
  extra: { locale?: "pl" | "en"; withItem?: boolean } = {},
) {
  await prisma.order.create({
    data: {
      orderNumber,
      userId,
      email: ORDER_EMAIL,
      status,
      ...(extra.locale ? { locale: extra.locale } : {}),
      ...(extra.withItem
        ? {
            items: {
              create: [
                {
                  variantId,
                  quantity: 1,
                  unitPrice: "123.00",
                  productNameSnapshot: "Klawiatura ze snapshotu",
                  variantAttributesSnapshot: {
                    categoryType: "keyboard",
                    layout: "TKL",
                    switch: "Brown",
                  },
                },
              ],
            },
          }
        : {}),
      subtotal: "123.00",
      shipping: "0.00",
      total: "123.00",
      shippingMethod: "COURIER",
      shippingAddress: ADDRESS,
      invoiceRequired: true,
      vatId: "1234563218",
      billingAddress: BILLING_ADDRESS,
      ...(invoiceNumber
        ? {
            invoice: {
              create: {
                number: invoiceNumber,
                issuedAt: new Date("2026-12-16T10:00:00Z"),
                saleDate: new Date("2026-12-16T00:00:00Z"),
              },
            },
          }
        : {}),
    },
  })
}

beforeAll(async () => {
  await purgeTestData()
  const owner = await prisma.user.create({
    data: { email: OWNER_EMAIL, passwordHash: "test-not-a-real-hash", role: "CUSTOMER" },
  })
  const other = await prisma.user.create({
    data: { email: OTHER_EMAIL, passwordHash: "test-not-a-real-hash", role: "CUSTOMER" },
  })
  userIds.owner = owner.id
  userIds.other = other.id
  await createOrder(NUMBERS.owned, owner.id, "PAID", INVOICE_NUMBERS.owned)
  await createOrder(NUMBERS.foreign, other.id, "PAID", INVOICE_NUMBERS.foreign)
  await createOrder(NUMBERS.guest, null, "PAID", INVOICE_NUMBERS.guest)
  await createOrder(NUMBERS.cancelled, owner.id, "CANCELLED", INVOICE_NUMBERS.cancelled)
  await createOrder(NUMBERS.withoutInvoice, owner.id, "PENDING")
  const category = await prisma.category.findFirstOrThrow()
  const product = await prisma.product.create({
    data: {
      slug: PRODUCT_SLUG,
      name: "Produkt do faktury",
      description: "Opis.",
      categoryId: category.id,
      variants: {
        create: [
          {
            sku: "OID-A",
            attributes: { categoryType: "keyboard", layout: "TKL", switch: "Brown" },
            priceGross: "123.00",
            stockQuantity: 10,
          },
        ],
      },
    },
    include: { variants: true },
  })
  variantId = product.variants[0]!.id
  // Zamówienia złożone w „en”: język z bazy, nie z żądania (to jest tu zawsze domyślny „pl”).
  await createOrder(NUMBERS.english, owner.id, "PAID", INVOICE_NUMBERS.english, {
    locale: "en",
    withItem: true,
  })
  await createOrder(NUMBERS.englishGuest, null, "PAID", INVOICE_NUMBERS.englishGuest, {
    locale: "en",
  })
})

beforeEach(() => {
  vi.mocked(renderToBuffer).mockClear()
  session.user = null
  cookieJar.value = undefined
})

afterEach(() => {
  vi.useRealTimers()
})

afterAll(async () => {
  await purgeTestData()
  await prisma.$disconnect()
})

// Cookie wydane przez serwer przy składaniu zamówienia: podpisane i ważne jeszcze godzinę.
function issued(orderNumber: string): string {
  return signOrderCookie(
    orderNumber,
    Math.floor(Date.now() / 1000) + 3600,
    process.env.AUTH_SECRET!,
  )
}

function asOwner() {
  session.user = { id: userIds.owner, role: "CUSTOMER" }
}

function asAdmin() {
  session.user = { id: ADMIN_ID, role: "ADMIN" }
}

function download(orderNumber: string) {
  return GET(new Request(`http://localhost/orders/${orderNumber}/invoice`), {
    params: Promise.resolve({ orderNumber }),
  })
}

async function expectPdf(response: Response, fileName: string): Promise<Buffer> {
  expect(response.status).toBe(200)
  expect(response.headers.get("content-type")).toBe("application/pdf")
  expect(response.headers.get("content-disposition")).toBe(`attachment; filename="${fileName}"`)
  const body = Buffer.from(await response.arrayBuffer())
  expect(body.subarray(0, 5).toString("latin1")).toBe("%PDF-")
  return body
}

// Kwoty „en” z formatMoney: spacja po „PLN” jest twarda (U+00A0).
const pln = (amount: string) => `PLN\u00a0${amount}`

// Drzewo ostatnio renderowanego dokumentu: język, tytuł i wszystkie teksty w kolejności.
function renderedDocument(): { language: string | undefined; texts: string[] } {
  type Props = { children?: ReactNode; language?: string }
  const element = vi.mocked(renderToBuffer).mock.calls.at(-1)![0] as unknown as ReactElement<Props>
  const document = (element.type as (props: Props) => ReactElement<Props>)(element.props)
  const texts: string[] = []
  const collect = (node: ReactNode) => {
    if (typeof node === "string" || typeof node === "number") texts.push(String(node))
    else if (Array.isArray(node)) node.forEach(collect)
    else if (isValidElement<Props>(node)) collect(node.props.children)
  }
  collect(document.props.children)
  return { language: document.props.language, texts }
}

async function expectNotFound(response: Response) {
  expect(response.status).toBe(404)
  expect(await response.text()).toBe("")
}

describe("GET /orders/[orderNumber]/invoice", () => {
  it("daje PDF faktury jako załącznik właścicielowi, adminowi przy każdym zamówieniu i gościowi z cookie tego zamówienia, także po anulowaniu", async () => {
    asOwner()
    await expectPdf(await download(NUMBERS.owned), "faktura-FV-1999-9301.pdf")
    await expectPdf(await download(NUMBERS.cancelled), "faktura-FV-1999-9304.pdf")

    asAdmin()
    await expectPdf(await download(NUMBERS.foreign), "faktura-FV-1999-9302.pdf")
    await expectPdf(await download(NUMBERS.guest), "faktura-FV-1999-9303.pdf")

    session.user = null
    cookieJar.value = issued(NUMBERS.guest)
    await expectPdf(await download(NUMBERS.guest), "faktura-FV-1999-9303.pdf")
  })

  it("daje fakturę zamówienia w „en” po angielsku, z nazwą pliku i językiem dokumentu „en”, każdemu widzowi", async () => {
    asOwner()
    const pdf = await expectPdf(await download(NUMBERS.english), "invoice-FV-1999-9305.pdf")
    expect(pdf.toString("latin1")).toContain("/Lang (en-GB)")
    const { language, texts } = renderedDocument()
    expect(language).toBe("en-GB")
    expect(texts).toEqual(
      expect.arrayContaining([
        "VAT invoice no. FV/1999/9305",
        "Date of issue",
        "Date of sale",
        "16/12/2026",
        "Seller",
        "Buyer",
        "Demo shop, this document is not an invoice within the meaning of the law",
        "Poland",
        "Layout: TKL · Switch: Brown",
        pln("100.00"),
        pln("23.00"),
        pln("123.00"),
        `Paid: ${pln("123.00")}`,
      ]),
    )
    // Dane sprzedawcy poza notką są te same w obu językach.
    expect(texts).toEqual(
      expect.arrayContaining(["Desk Gear sp. z o.o.", "ul. Przykładowa 1", "00-001 Warszawa"]),
    )
    expect(texts).not.toContain("Polska")
    expect(texts.join("\n")).not.toContain("Sklep demonstracyjny")

    // Admin i gość dostają tę samą fakturę w języku zamówienia, choć ich żądanie jest w „pl”.
    asAdmin()
    await expectPdf(await download(NUMBERS.englishGuest), "invoice-FV-1999-9306.pdf")
    expect(renderedDocument().language).toBe("en-GB")
    session.user = null
    cookieJar.value = issued(NUMBERS.englishGuest)
    await expectPdf(await download(NUMBERS.englishGuest), "invoice-FV-1999-9306.pdf")
    expect(renderedDocument().language).toBe("en-GB")

    // Zamówienie w „pl” zostaje po polsku.
    asOwner()
    await expectPdf(await download(NUMBERS.owned), "faktura-FV-1999-9301.pdf")
    const polish = renderedDocument()
    expect(polish.language).toBe("pl-PL")
    expect(polish.texts).toContain(
      "Sklep demonstracyjny, dokument nie jest fakturą w rozumieniu przepisów",
    )
  })

  it("odpowiada tym samym pustym 404 każdemu innemu widzowi, dla nieznanego numeru i zamówienia bez faktury", async () => {
    asOwner()
    await expectNotFound(await download(NUMBERS.foreign))
    await expectNotFound(await download(NUMBERS.unknown))
    await expectNotFound(await download(NUMBERS.withoutInvoice))
    // Zalogowany przy zamówieniu gościa, nawet z pasującym cookie zamówienia.
    cookieJar.value = issued(NUMBERS.guest)
    await expectNotFound(await download(NUMBERS.guest))

    asAdmin()
    await expectNotFound(await download(NUMBERS.unknown))
    await expectNotFound(await download(NUMBERS.withoutInvoice))

    session.user = null
    cookieJar.value = undefined
    await expectNotFound(await download(NUMBERS.guest))
    await expectNotFound(await download(NUMBERS.owned))
    // Cookie z innym numerem i sam numer bez podpisu.
    cookieJar.value = issued(NUMBERS.owned)
    await expectNotFound(await download(NUMBERS.guest))
    cookieJar.value = NUMBERS.guest
    await expectNotFound(await download(NUMBERS.guest))
    // Cookie tego numeru przy zamówieniu bez faktury.
    cookieJar.value = issued(NUMBERS.withoutInvoice)
    await expectNotFound(await download(NUMBERS.withoutInvoice))
  })

  it("dwa pobrania tej samej faktury w różnych chwilach dają identyczne bajty", async () => {
    asOwner()
    const first = await expectPdf(await download(NUMBERS.owned), "faktura-FV-1999-9301.pdf")
    vi.setSystemTime(new Date(Date.now() + 60 * 60 * 1000))
    const second = await expectPdf(await download(NUMBERS.owned), "faktura-FV-1999-9301.pdf")

    expect(second.equals(first)).toBe(true)

    const firstEnglish = await expectPdf(
      await download(NUMBERS.english),
      "invoice-FV-1999-9305.pdf",
    )
    vi.setSystemTime(new Date(Date.now() + 2 * 60 * 60 * 1000))
    const secondEnglish = await expectPdf(
      await download(NUMBERS.english),
      "invoice-FV-1999-9305.pdf",
    )
    expect(secondEnglish.equals(firstEnglish)).toBe(true)
  })
})
