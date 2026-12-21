import { NextIntlClientProvider } from "next-intl"
import { createElement, type ComponentProps, type ReactNode } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"

// Strona renderuje sekcję „Zmień status”: jej akcja importuje auth (next-auth nie ładuje się w node-owym Vitest),
// a komponent kliencki woła useRouter, którego renderToStaticMarkup nie montuje. Oba mockowane jak w innych testach.
vi.mock("@/lib/auth/auth", () => ({
  auth: vi.fn(async () => null),
  signIn: vi.fn(),
  signOut: vi.fn(),
}))
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({ refresh: vi.fn() }),
}))

import AdminOrderDetailsPage from "@/app/admin/orders/[number]/page"
import { getOrderForAdmin } from "@/features/orders/services/order.service"
import { messages } from "@/i18n/messages"
import { prisma } from "@/lib/db/prisma"

// Realna baza (Prisma → DATABASE_URL), bez mockowania Prismy; `notFound()` jest prawdziwe. Strona nie sprawdza roli
// (pilnują jej proxy i layout panelu), więc test nie potrzebuje sesji.
const ACCOUNT_EMAIL = "admin-order-details-account@desk-gear.test"
const AUTHOR_EMAIL = "admin-order-details-author@desk-gear.test"
const DELETED_AUTHOR_EMAIL = "admin-order-details-deleted@desk-gear.test"
const ORDER_EMAIL = "admin-order-details-order@desk-gear.test"
const PRODUCT_SLUG = "admin-order-details-product"
const NUMBERS = {
  account: "DG-9005-0001",
  guest: "DG-9005-0002",
  deletedAuthor: "DG-9005-0003",
  numbered: "DG-9005-0004",
  unknown: "DG-9005-9999",
}
const ATTRS = { categoryType: "keyboard", layout: "TKL", switch: "Brown", color: "Czarny" }
const ADDRESS = {
  fullName: "Jan Kowalski",
  line1: "ul. Testowa 1",
  city: "Warszawa",
  postalCode: "00-001",
  country: "Polska",
}
const INVOICE_ADDRESS = {
  fullName: "Acme Sp. z o.o.",
  line1: "ul. Firmowa 5",
  city: "Kraków",
  postalCode: "30-001",
  country: "Polska",
}

let variantId = ""
let accountUserId = ""

async function purgeTestData() {
  await prisma.order.deleteMany({ where: { orderNumber: { in: Object.values(NUMBERS) } } })
  await prisma.user.deleteMany({
    where: { email: { in: [ACCOUNT_EMAIL, AUTHOR_EMAIL, DELETED_AUTHOR_EMAIL] } },
  })
  await prisma.product.deleteMany({ where: { slug: PRODUCT_SLUG } })
}

async function createOrder(
  orderNumber: string,
  userId: string | null,
  extra: Record<string, unknown> = {},
) {
  await prisma.order.create({
    data: {
      orderNumber,
      userId,
      email: ORDER_EMAIL,
      status: "PAID",
      subtotal: "39.98",
      shipping: "0.00",
      total: "39.98",
      shippingMethod: "COURIER",
      shippingAddress: ADDRESS,
      // 12:05 w Warszawie (lato, UTC+2).
      createdAt: new Date("2026-07-01T10:05:00Z"),
      items: {
        create: [
          {
            variantId,
            quantity: 2,
            unitPrice: "19.99",
            productNameSnapshot: "Klawiatura ze snapshotu",
            variantAttributesSnapshot: ATTRS,
          },
        ],
      },
      ...extra,
    },
  })
}

beforeAll(async () => {
  await purgeTestData()
  const account = await prisma.user.create({
    data: { email: ACCOUNT_EMAIL, passwordHash: "test-not-a-real-hash", role: "CUSTOMER" },
  })
  const author = await prisma.user.create({
    data: { email: AUTHOR_EMAIL, passwordHash: "test-not-a-real-hash", role: "ADMIN" },
  })
  accountUserId = account.id
  const category = await prisma.category.findFirstOrThrow()
  const product = await prisma.product.create({
    data: {
      slug: PRODUCT_SLUG,
      name: "Produkt bieżący, inny niż w snapshocie",
      description: "Opis.",
      categoryId: category.id,
      variants: {
        create: [{ sku: "AOD-D", attributes: ATTRS, priceGross: "99.00", stockQuantity: 10 }],
      },
    },
    include: { variants: true },
  })
  variantId = product.variants[0]!.id
  await createOrder(NUMBERS.account, accountUserId, {
    invoiceRequired: true,
    vatId: "1234563218",
    billingAddress: INVOICE_ADDRESS,
    statusChanges: {
      create: [
        { fromStatus: null, toStatus: "PENDING", changedAt: new Date("2026-07-01T10:05:00Z") },
        {
          fromStatus: "PENDING",
          toStatus: "PAID",
          changedById: author.id,
          changedAt: new Date("2026-07-02T08:30:00Z"),
        },
      ],
    },
  })
  await createOrder(NUMBERS.guest, null)
  await createOrder(NUMBERS.numbered, null, {
    invoiceRequired: true,
    vatId: "1234563218",
    billingAddress: INVOICE_ADDRESS,
    invoice: {
      create: {
        number: "FV/9005/0001",
        issuedAt: new Date("2026-07-02T08:30:00Z"),
        saleDate: new Date("2026-07-02"),
      },
    },
  })
})

afterAll(async () => {
  await purgeTestData()
  await prisma.$disconnect()
})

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

async function renderPage(number: string) {
  const element = await AdminOrderDetailsPage({ params: Promise.resolve({ number }) })
  return renderToStaticMarkup(withIntl(element))
}

// Tekst widoczny na stronie: bez znaczników, spacje twarde jako zwykłe, białe znaki zwinięte.
function textOf(markup: string) {
  return markup
    .replace(/<[^>]+>/g, " ")
    .replace(/ /g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

// Terminy (dt) i opisy (dd) pierwszej listy szczegółów zamówienia, tekst bez znaczników.
function detailsOf(markup: string) {
  const list = markup.match(/<dl[^>]*>([\s\S]*?)<\/dl>/)?.[1] ?? ""
  return [...list.matchAll(/<dt[^>]*>([\s\S]*?)<\/dt>\s*<dd[^>]*>([\s\S]*?)<\/dd>/g)].map(
    ([, term = "", description = ""]) => ({
      term: textOf(term),
      description: textOf(description),
    }),
  )
}

describe("strona szczegółów zamówienia /admin/orders/[number]", () => {
  it("pokazuje od góry: link powrotu do listy, nagłówek, listę danych z „Klient”, pozycje ze snapshotu i podsumowanie", async () => {
    const markup = await renderPage(NUMBERS.account)

    expect(markup).toMatch(/<a[^>]*href="\/admin\/orders"[^>]*>Wróć do zamówień<\/a>/)
    expect(markup).toMatch(new RegExp(`<h1[^>]*>Zamówienie ${NUMBERS.account}</h1>`))
    const at = (needle: string) => markup.indexOf(needle)
    expect(at("Wróć do zamówień")).toBeLessThan(at("<h1"))
    expect(at("<h1")).toBeLessThan(at("<dl"))
    expect(at("<dl")).toBeLessThan(at("Zamówione produkty"))
    expect(at("Zamówione produkty")).toBeLessThan(at("Podsumowanie"))

    expect(detailsOf(markup)).toEqual([
      { term: "Numer zamówienia", description: NUMBERS.account },
      { term: "Data złożenia", description: "01.07.2026, 12:05" },
      { term: "Status", description: "Opłacone" },
      { term: "E-mail", description: ORDER_EMAIL },
      { term: "Klient", description: "Konto" },
      {
        term: "Adres dostawy",
        description: "Jan Kowalski ul. Testowa 1 00-001 Warszawa Polska",
      },
      {
        term: "Faktura",
        description: "Acme Sp. z o.o. NIP: 1234563218 ul. Firmowa 5 30-001 Kraków Polska",
      },
    ])

    const text = textOf(markup)
    expect(text).toContain("Klawiatura ze snapshotu")
    expect(text).toContain("Ilość: 2")
    expect(text).toContain("Razem 39,98 zł")
  })

  it("zamówienie gościa ma „Klient” = „Gość”, a zamówienie bez faktury nie ma wpisu „Faktura”", async () => {
    const entries = detailsOf(await renderPage(NUMBERS.guest))

    expect(entries.find((entry) => entry.term === "Klient")!.description).toBe("Gość")
    expect(entries.map((entry) => entry.term)).not.toContain("Faktura")
  })

  it("zamówienie z rekordem faktury pokazuje w sekcji „Faktura” numer, link pobrania i dane nabywcy", async () => {
    const markup = await renderPage(NUMBERS.numbered)

    expect(detailsOf(markup).find((entry) => entry.term === "Faktura")!.description).toBe(
      "Numer faktury: FV/9005/0001 Pobierz fakturę (PDF) Acme Sp. z o.o. NIP: 1234563218 ul. Firmowa 5 30-001 Kraków Polska",
    )
    expect(markup).toMatch(
      new RegExp(
        `<a[^>]*href="/orders/${NUMBERS.numbered}/invoice"[^>]*>Pobierz fakturę \\(PDF\\)</a>`,
      ),
    )
  })

  it("czyta zamówienie dla panelu z autorem zmiany statusu i odpowiada 404 dla nieznanego numeru", async () => {
    const order = await getOrderForAdmin(NUMBERS.account)
    expect(order.hasAccount).toBe(true)
    expect(order.invoice?.number).toBeNull()
    expect((await getOrderForAdmin(NUMBERS.numbered)).invoice?.number).toBe("FV/9005/0001")
    expect(order.statusHistory.map((entry) => [entry.status, entry.authorEmail])).toEqual([
      ["PENDING", null],
      ["PAID", AUTHOR_EMAIL],
    ])

    // Usunięty autor (FK SetNull) wygląda w odczycie jak wpis systemowy.
    const deletedAuthor = await prisma.user.create({
      data: { email: DELETED_AUTHOR_EMAIL, passwordHash: "test-not-a-real-hash", role: "ADMIN" },
    })
    await createOrder(NUMBERS.deletedAuthor, null, {
      statusChanges: {
        create: [{ fromStatus: null, toStatus: "PAID", changedById: deletedAuthor.id }],
      },
    })
    await prisma.user.delete({ where: { id: deletedAuthor.id } })
    const orphaned = await getOrderForAdmin(NUMBERS.deletedAuthor)
    expect(orphaned.statusHistory.map((entry) => entry.authorEmail)).toEqual([null])

    const expected = { digest: expect.stringContaining("NEXT_HTTP_ERROR_FALLBACK;404") }
    await expect(getOrderForAdmin(NUMBERS.unknown)).rejects.toMatchObject(expected)
    await expect(renderPage(NUMBERS.unknown)).rejects.toMatchObject(expected)
  })
})
