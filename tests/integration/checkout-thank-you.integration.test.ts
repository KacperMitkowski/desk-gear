import { NextIntlClientProvider } from "next-intl"
import { createElement, type ComponentProps, type ReactNode } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

// Realna baza (Prisma → DATABASE_URL), bez mockowania Prismy. Sesja (auth) i cookies są mockowane
// jak w checkout-place-order: next/headers nie działa w node-owym Vitest. `notFound()` jest prawdziwe.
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

// useRouter wymaga zamontowanego routera aplikacji, którego renderToStaticMarkup nie ma; notFound() zostaje prawdziwe.
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({ refresh: vi.fn() }),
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

import ThankYouPage from "@/app/checkout/[orderNumber]/thank-you/page"
import { messages } from "@/i18n/messages"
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

const OWNER_EMAIL = "thank-you-owner@desk-gear.test"
const OTHER_EMAIL = "thank-you-other@desk-gear.test"
const ORDER_EMAIL = "thank-you-order@desk-gear.test"
const PRODUCT_SLUG = "thank-you-product"
const NUMBERS = {
  owned: "DG-9001-0001",
  foreign: "DG-9001-0002",
  guest: "DG-9001-0003",
  guestNewer: "DG-9001-0004",
  invoiced: "DG-9001-0005",
  pending: "DG-9001-0006",
  numbered: "DG-9001-0007",
  unknown: "DG-9001-9999",
}
const ATTRS_A = { categoryType: "keyboard", layout: "TKL", switch: "Brown", color: "Czarny" }
const ATTRS_B = { categoryType: "keyboard", layout: "60", switch: "Red", color: "Biały" }
const ADDRESS = {
  fullName: "Jan Kowalski",
  line1: "ul. Testowa 1",
  line2: "m. 2",
  city: "Warszawa",
  postalCode: "00-001",
  country: "Polska",
}

const INVOICE_ADDRESS = {
  fullName: "Acme Sp. z o.o.",
  line1: "ul. Firmowa 5",
  line2: "lok. 7",
  city: "Kraków",
  postalCode: "30-001",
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

const userIds = { owner: "", other: "" }
const variantIds = { a: "", b: "" }

async function purgeTestData() {
  await prisma.order.deleteMany({ where: { orderNumber: { in: Object.values(NUMBERS) } } })
  await prisma.order.deleteMany({ where: { email: ORDER_EMAIL } })
  await prisma.user.deleteMany({ where: { email: { in: [OWNER_EMAIL, OTHER_EMAIL] } } })
  await prisma.product.deleteMany({ where: { slug: PRODUCT_SLUG } })
}

async function createOrder(
  orderNumber: string,
  userId: string | null,
  invoice?: { vatId: string; billingAddress: typeof ADDRESS; number?: string },
  status: "PENDING" | "PAID" = "PAID",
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
      ...(invoice
        ? { invoiceRequired: true, vatId: invoice.vatId, billingAddress: invoice.billingAddress }
        : {}),
      ...(invoice?.number
        ? {
            invoice: {
              create: {
                number: invoice.number,
                issuedAt: new Date("2026-07-02T08:30:00Z"),
                saleDate: new Date("2026-07-02"),
              },
            },
          }
        : {}),
      items: {
        create: [
          {
            variantId: variantIds.a,
            quantity: 2,
            unitPrice: "19.99",
            productNameSnapshot: "Klawiatura ze snapshotu",
            variantAttributesSnapshot: ATTRS_A,
          },
          {
            variantId: variantIds.b,
            quantity: 1,
            unitPrice: "5.00",
            productNameSnapshot: "Podkładka ze snapshotu",
            variantAttributesSnapshot: ATTRS_B,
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
  const other = await prisma.user.create({
    data: { email: OTHER_EMAIL, passwordHash: "test-not-a-real-hash", role: "CUSTOMER" },
  })
  userIds.owner = owner.id
  userIds.other = other.id
  const category = await prisma.category.findFirstOrThrow()
  const product = await prisma.product.create({
    data: {
      slug: PRODUCT_SLUG,
      name: "Produkt bieżący, inny niż w snapshotach",
      description: "Opis.",
      categoryId: category.id,
      variants: {
        create: [
          { sku: "TY-A", attributes: ATTRS_A, priceGross: "99.00", stockQuantity: 10 },
          { sku: "TY-B", attributes: ATTRS_B, priceGross: "99.00", stockQuantity: 10 },
        ],
      },
    },
    include: { variants: true },
  })
  variantIds.a = product.variants.find((v) => v.sku === "TY-A")!.id
  variantIds.b = product.variants.find((v) => v.sku === "TY-B")!.id
  await createOrder(NUMBERS.owned, userIds.owner)
  await createOrder(NUMBERS.foreign, userIds.other)
  await createOrder(NUMBERS.guest, null)
  await createOrder(NUMBERS.guestNewer, null)
  await createOrder(NUMBERS.invoiced, null, {
    vatId: "1234563218",
    billingAddress: INVOICE_ADDRESS,
  })
  await createOrder(NUMBERS.pending, null, undefined, "PENDING")
  await createOrder(NUMBERS.numbered, null, {
    vatId: "1234563218",
    billingAddress: INVOICE_ADDRESS,
    number: "FV/9001/0001",
  })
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
  const element = await ThankYouPage({ params: Promise.resolve({ orderNumber }) })
  return renderToStaticMarkup(withIntl(element))
}

// Tekst widoczny na stronie: bez znaczników, spacje twarde jako zwykłe, białe znaki zwinięte.
function textOf(markup: string) {
  return markup
    .replace(/<[^>]+>/g, " ")
    .replace(/ /g, " ")
    .replace(/\s+/g, " ")
}

async function notFoundDigest() {
  try {
    notFound()
  } catch (caught) {
    return (caught as { digest: string }).digest
  }
}

function expectFullPage(markup: string, orderNumber: string) {
  const text = textOf(markup)
  expect(text).toContain("Dziękujemy za zamówienie")
  expect(text).toContain(orderNumber)
  expect(text).toContain("Opłacone")
  expect(text).toContain(ORDER_EMAIL)
  for (const part of ["Jan Kowalski", "ul. Testowa 1", "m. 2", "00-001 Warszawa", "Polska"]) {
    expect(text).toContain(part)
  }
  // Pozycje ze snapshotów (nie z bieżącego produktu): nazwa, atrybuty wariantu, ilość, cena jednostkowa.
  expect(text).toContain("Klawiatura ze snapshotu")
  // JSONB nie zachowuje kolejności kluczy, więc atrybuty sprawdzamy pojedynczo.
  for (const part of ["Układ: TKL", "Przełącznik: Brown", "Kolor: Czarny"])
    expect(text).toContain(part)
  expect(text).toContain("Ilość: 2")
  expect(text).toContain("19,99 zł")
  expect(text).toContain("Podkładka ze snapshotu")
  for (const part of ["Układ: 60", "Przełącznik: Red", "Kolor: Biały"]) expect(text).toContain(part)
  expect(text).toContain("Ilość: 1")
  expect(text).toContain("5,00 zł")
  expect(text).not.toContain("Produkt bieżący")
  expect(text).toContain("Kurier")
  expect(text).toContain("0,00 zł")
  expect(text).toContain("44,98 zł")
  expect(markup).toMatch(/<a[^>]*href="\/products"[^>]*>Kontynuuj zakupy<\/a>/)
}

describe("strona podziękowania /checkout/[orderNumber]/thank-you", () => {
  it("właściciel (zalogowany po userId albo gość z cookie z tym numerem) widzi pełną stronę z pozycjami ze snapshotów", async () => {
    session.userId = userIds.owner
    expectFullPage(await renderPage(NUMBERS.owned), NUMBERS.owned)

    session.userId = null
    cookieJar.value = issued(NUMBERS.guest)
    expectFullPage(await renderPage(NUMBERS.guest), NUMBERS.guest)
  })

  it("odpowiada 404 dla nieznanego numeru, cudzego zamówienia, zamówienia gościa otwartego przez zalogowanego, gościa bez cookie, z cookie z innym numerem i z nadpisanym cookie wcześniejszego zamówienia", async () => {
    const digest = await notFoundDigest()
    const expected = { digest }

    session.userId = userIds.owner
    await expect(renderPage(NUMBERS.unknown)).rejects.toMatchObject(expected)
    await expect(renderPage(NUMBERS.foreign)).rejects.toMatchObject(expected)
    // Zalogowany otwiera zamówienie gościa, nawet z pasującym cookie z wcześniejszego zamówienia gościa.
    cookieJar.value = issued(NUMBERS.guest)
    await expect(renderPage(NUMBERS.guest)).rejects.toMatchObject(expected)

    session.userId = null
    cookieJar.value = undefined
    await expect(renderPage(NUMBERS.guest)).rejects.toMatchObject(expected)
    cookieJar.value = issued(NUMBERS.foreign)
    await expect(renderPage(NUMBERS.guest)).rejects.toMatchObject(expected)
    await expect(renderPage(NUMBERS.unknown)).rejects.toMatchObject(expected)

    // Drugie zamówienie gościa nadpisało cookie: strona wcześniejszego zamówienia odpowiada 404, nowego działa.
    cookieJar.value = issued(NUMBERS.guestNewer)
    await expect(renderPage(NUMBERS.guest)).rejects.toMatchObject(expected)
    expect(textOf(await renderPage(NUMBERS.guestNewer))).toContain(NUMBERS.guestNewer)
  })

  it("odpowiada 404 gościowi z cookie bez ważnego podpisu: sam numer zamówienia (także cudzego), wygasły termin", async () => {
    const digest = await notFoundDigest()
    const expected = { digest }

    // Numery są kolejne: ręcznie wpisany numer nie może otworzyć cudzego zamówienia, gościa ani użytkownika.
    cookieJar.value = NUMBERS.guest
    await expect(renderPage(NUMBERS.guest)).rejects.toMatchObject(expected)
    cookieJar.value = NUMBERS.owned
    await expect(renderPage(NUMBERS.owned)).rejects.toMatchObject(expected)

    cookieJar.value = signOrderCookie(
      NUMBERS.guest,
      Math.floor(Date.now() / 1000) - 1,
      process.env.AUTH_SECRET!,
    )
    await expect(renderPage(NUMBERS.guest)).rejects.toMatchObject(expected)
  })
})

describe("wpis „Faktura” na stronie podziękowania", () => {
  // Terminy (dt) i opisy (dd) pierwszej listy szczegółów zamówienia, tekst bez znaczników.
  function detailsOf(markup: string) {
    const list = markup.match(/<dl[^>]*>([\s\S]*?)<\/dl>/)?.[1] ?? ""
    return [...list.matchAll(/<dt[^>]*>([\s\S]*?)<\/dt>\s*<dd[^>]*>([\s\S]*?)<\/dd>/g)].map(
      ([, term = "", description = ""]) => ({
        term: textOf(term).trim(),
        description: textOf(description).trim(),
      }),
    )
  }

  it("zamówienie z fakturą ma wpis „Faktura” zaraz po adresie dostawy, z liniami z zapisanego zamówienia", async () => {
    cookieJar.value = issued(NUMBERS.invoiced)
    const details = detailsOf(await renderPage(NUMBERS.invoiced))

    const terms = details.map((entry) => entry.term)
    expect(terms[terms.indexOf("Adres dostawy") + 1]).toBe("Faktura")
    expect(details.find((entry) => entry.term === "Faktura")!.description).toBe(
      "Acme Sp. z o.o. NIP: 1234563218 ul. Firmowa 5 lok. 7 30-001 Kraków Polska",
    )
  })

  it("zamówienie z rekordem faktury pokazuje numer faktury i link pobrania przed danymi nabywcy", async () => {
    cookieJar.value = issued(NUMBERS.numbered)
    const markup = await renderPage(NUMBERS.numbered)

    expect(detailsOf(markup).find((entry) => entry.term === "Faktura")!.description).toBe(
      "Numer faktury: FV/9001/0001 Pobierz fakturę (PDF) Acme Sp. z o.o. NIP: 1234563218 ul. Firmowa 5 lok. 7 30-001 Kraków Polska",
    )
    expect(markup).toMatch(
      new RegExp(
        `<a[^>]*href="/orders/${NUMBERS.numbered}/invoice"[^>]*>Pobierz fakturę \\(PDF\\)</a>`,
      ),
    )
  })

  it("zamówienie bez faktury nie ma wpisu „Faktura”", async () => {
    session.userId = userIds.owner
    const details = detailsOf(await renderPage(NUMBERS.owned))

    expect(details.map((entry) => entry.term)).not.toContain("Faktura")
  })
})

describe("komunikat o potwierdzaniu płatności na stronie podziękowania", () => {
  it("zamówienie PENDING ma pełną stronę, status „Oczekuje na płatność” i komunikat pod nagłówkiem, a opłacone nie ma komunikatu", async () => {
    cookieJar.value = issued(NUMBERS.pending)
    const pending = await renderPage(NUMBERS.pending)
    const text = textOf(pending)

    expect(text).toContain("Oczekuje na płatność")
    expect(text).toContain("Potwierdzamy płatność…")
    expect(text).toContain(NUMBERS.pending)
    expect(text).toContain("Klawiatura ze snapshotu")
    expect(text).toContain("44,98 zł")
    expect(pending.indexOf("</h1>")).toBeLessThan(pending.indexOf("Potwierdzamy płatność…"))
    expect(pending.indexOf("Potwierdzamy płatność…")).toBeLessThan(pending.indexOf("<dl"))

    session.userId = userIds.owner
    const paid = textOf(await renderPage(NUMBERS.owned))
    expect(paid).toContain("Opłacone")
    expect(paid).not.toContain("Potwierdzamy płatność…")
    expect(paid).not.toContain("Płatność jest jeszcze potwierdzana")
  })
})
