import { renderToStaticMarkup } from "react-dom/server"
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

// Realna baza (Prisma → DATABASE_URL), bez mockowania Prismy. Sesja (auth) jest mockowana jak w
// checkout-thank-you: next-auth nie działa w node-owym Vitest.
const session = vi.hoisted(() => ({ userId: null as string | null }))
vi.mock("@/lib/auth/auth", () => ({
  auth: vi.fn(async () => (session.userId ? { user: { id: session.userId } } : null)),
  signIn: vi.fn(),
  signOut: vi.fn(),
}))

import AccountOrdersPage from "@/app/account/orders/page"
import { prisma } from "@/lib/db/prisma"

const OWNER_EMAIL = "account-orders-owner@desk-gear.test"
const OTHER_EMAIL = "account-orders-other@desk-gear.test"
const ORDER_EMAIL = "account-orders-order@desk-gear.test"
const NUMBERS = {
  oldest: "DG-9002-0001",
  tieLow: "DG-9002-0002",
  tieHigh: "DG-9002-0003",
  newest: "DG-9002-0004",
  seedStyle: "ORD-900001",
  foreign: "DG-9002-0005",
  guest: "DG-9002-0006",
}
const ADDRESS = {
  fullName: "Jan Kowalski",
  line1: "ul. Testowa 1",
  city: "Warszawa",
  postalCode: "00-001",
  country: "Polska",
}

const userIds = { owner: "", other: "" }

async function purgeTestData() {
  await prisma.order.deleteMany({ where: { orderNumber: { in: Object.values(NUMBERS) } } })
  await prisma.order.deleteMany({ where: { email: ORDER_EMAIL } })
  await prisma.user.deleteMany({ where: { email: { in: [OWNER_EMAIL, OTHER_EMAIL] } } })
}

async function createOrder(
  orderNumber: string,
  userId: string | null,
  createdAt: string,
  status: "PAID" | "SHIPPED" | "CANCELLED",
  total: string,
) {
  await prisma.order.create({
    data: {
      orderNumber,
      userId,
      email: ORDER_EMAIL,
      status,
      subtotal: total,
      shipping: "0.00",
      total,
      shippingMethod: "COURIER",
      shippingAddress: ADDRESS,
      createdAt: new Date(createdAt),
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
  // Wstawione poza kolejnością, żeby sortowanie nie wynikało z kolejności zapisu.
  await createOrder(NUMBERS.tieLow, owner.id, "2026-03-10T10:00:00Z", "PAID", "100.00")
  await createOrder(NUMBERS.newest, owner.id, "2026-04-01T08:00:00Z", "SHIPPED", "250.50")
  await createOrder(NUMBERS.oldest, owner.id, "2026-01-02T10:00:00Z", "CANCELLED", "49.99")
  await createOrder(NUMBERS.tieHigh, owner.id, "2026-03-10T10:00:00Z", "PAID", "75.00")
  await createOrder(NUMBERS.seedStyle, owner.id, "2026-02-01T10:00:00Z", "PAID", "10.00")
  await createOrder(NUMBERS.foreign, other.id, "2026-05-01T10:00:00Z", "PAID", "11.00")
  await createOrder(NUMBERS.guest, null, "2026-05-02T10:00:00Z", "PAID", "12.00")
})

beforeEach(() => {
  session.userId = null
})

afterAll(async () => {
  await purgeTestData()
  await prisma.$disconnect()
})

describe("strona /account/orders", () => {
  it("pokazuje tylko zamówienia zalogowanego, od najnowszego, a przy równym createdAt malejąco po numerze, razem z zamówieniem w stylu seeda", async () => {
    session.userId = userIds.owner

    const markup = renderToStaticMarkup(await AccountOrdersPage())

    expect(markup).toContain("Moje zamówienia")
    const listed = [...markup.matchAll(/href="\/account\/orders\/([^"]+)"/g)].map((m) => m[1])
    expect(listed).toEqual([
      NUMBERS.newest,
      NUMBERS.tieHigh,
      NUMBERS.tieLow,
      NUMBERS.seedStyle,
      NUMBERS.oldest,
    ])
    // Wiersz zamówienia ORD-: te same kolumny co każde inne (R17): data (Europe/Warsaw), status, kwota.
    const seedRow = markup.split("<tr>").find((row) => row.includes("ORD-900001"))!
    expect(seedRow).toContain("01.02.2026")
    expect(seedRow).toContain("Opłacone")
    expect(seedRow).toContain("10,00")
  })
})
