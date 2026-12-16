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
  unknown: "DG-9003-9999",
}
// Numery faktur testu: rok spoza sekwencji, żeby nie zderzyć się z fakturami wystawionymi przez changeStatus.
const INVOICE_NUMBERS = {
  owned: "FV/1999/9301",
  foreign: "FV/1999/9302",
  guest: "FV/1999/9303",
  cancelled: "FV/1999/9304",
}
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

async function purgeTestData() {
  // Faktury znikają razem z zamówieniem (onDelete Cascade).
  await prisma.order.deleteMany({ where: { orderNumber: { in: Object.values(NUMBERS) } } })
  await prisma.user.deleteMany({ where: { email: { in: [OWNER_EMAIL, OTHER_EMAIL] } } })
}

async function createOrder(
  orderNumber: string,
  userId: string | null,
  status: OrderStatus,
  invoiceNumber?: string,
) {
  await prisma.order.create({
    data: {
      orderNumber,
      userId,
      email: ORDER_EMAIL,
      status,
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
})

beforeEach(() => {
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
  })
})
