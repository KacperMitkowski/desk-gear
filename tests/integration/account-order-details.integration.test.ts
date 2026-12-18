import { NextIntlClientProvider } from "next-intl"
import { createElement, type ComponentProps, type ReactNode } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

// Realna baza (Prisma → DATABASE_URL), bez mockowania Prismy. Sesja (auth) i cookies są mockowane
// jak w checkout-thank-you: next/headers i next-auth nie działają w node-owym Vitest. `notFound()`
// i `redirect()` są prawdziwe.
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
    getLocale: async () => "pl",
    getTranslations: async (namespace?: string) =>
      createTranslator({
        locale: "pl",
        messages: messages as never,
        namespace: namespace as never,
      }),
  }
})

import { notFound } from "next/navigation"

import AccountOrderDetailsPage from "@/app/account/orders/[orderNumber]/page"
import { messages } from "@/i18n/messages"
import { prisma } from "@/lib/db/prisma"
import { signOrderCookie } from "@/lib/orders/order-cookie-signature"

const OWNER_EMAIL = "account-order-details-owner@desk-gear.test"
const OTHER_EMAIL = "account-order-details-other@desk-gear.test"
const ORDER_EMAIL = "account-order-details-order@desk-gear.test"
const PRODUCT_SLUG = "account-order-details-product"
const NUMBERS = {
  owned: "DG-9003-0001",
  invoiced: "DG-9003-0002",
  foreign: "DG-9003-0003",
  guest: "DG-9003-0004",
  numbered: "DG-9003-0005",
  unknown: "DG-9003-9999",
}
const ATTRS = { categoryType: "keyboard", layout: "TKL", switch: "Brown", color: "Czarny" }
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
let variantId = ""

async function purgeTestData() {
  await prisma.order.deleteMany({ where: { orderNumber: { in: Object.values(NUMBERS) } } })
  await prisma.order.deleteMany({ where: { email: ORDER_EMAIL } })
  await prisma.user.deleteMany({ where: { email: { in: [OWNER_EMAIL, OTHER_EMAIL] } } })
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
      name: "Produkt bieżący, inny niż w snapshocie",
      description: "Opis.",
      categoryId: category.id,
      variants: {
        create: [{ sku: "AOD-A", attributes: ATTRS, priceGross: "99.00", stockQuantity: 10 }],
      },
    },
    include: { variants: true },
  })
  variantId = product.variants[0]!.id
  // Wpisy historii zapisane od najnowszego, żeby kolejność na stronie nie była kolejnością zapisu.
  await createOrder(NUMBERS.owned, userIds.owner, {
    statusChanges: {
      create: [
        { fromStatus: "PENDING", toStatus: "PAID", changedAt: new Date("2026-07-02T08:30:00Z") },
        { fromStatus: null, toStatus: "PENDING", changedAt: new Date("2026-07-01T10:05:00Z") },
      ],
    },
  })
  await createOrder(NUMBERS.invoiced, userIds.owner, {
    invoiceRequired: true,
    vatId: "1234563218",
    billingAddress: INVOICE_ADDRESS,
  })
  await createOrder(NUMBERS.numbered, userIds.owner, {
    invoiceRequired: true,
    vatId: "1234563218",
    billingAddress: INVOICE_ADDRESS,
    invoice: {
      create: {
        number: "FV/9003/0001",
        issuedAt: new Date("2026-07-02T08:30:00Z"),
        saleDate: new Date("2026-07-02"),
      },
    },
  })
  await createOrder(NUMBERS.foreign, userIds.other)
  await createOrder(NUMBERS.guest, null)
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
  const element = await AccountOrderDetailsPage({ params: Promise.resolve({ orderNumber }) })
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

function digestOf(call: () => unknown) {
  try {
    call()
  } catch (caught) {
    return (caught as { digest: string }).digest
  }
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

describe("strona szczegółów zamówienia /account/orders/[orderNumber]", () => {
  it("właściciel widzi od góry: link powrotu, nagłówek, listę danych z datą złożenia, pozycje ze snapshotu i podsumowanie", async () => {
    session.userId = userIds.owner
    const markup = await renderPage(NUMBERS.owned)

    expect(markup).toMatch(/<a[^>]*href="\/account\/orders\?page=1"[^>]*>Wróć do zamówień<\/a>/)
    expect(markup).toMatch(new RegExp(`<h1[^>]*>Zamówienie ${NUMBERS.owned}</h1>`))
    const at = (needle: string) => markup.indexOf(needle)
    expect(at("Wróć do zamówień")).toBeLessThan(at("<h1"))
    expect(at("<h1")).toBeLessThan(at("<dl"))
    expect(at("<dl")).toBeLessThan(at("Zamówione produkty"))
    expect(at("Zamówione produkty")).toBeLessThan(at("Podsumowanie"))

    expect(detailsOf(markup)).toEqual([
      { term: "Numer zamówienia", description: NUMBERS.owned },
      { term: "Data złożenia", description: "01.07.2026, 12:05" },
      { term: "Status", description: "Opłacone" },
      { term: "E-mail", description: ORDER_EMAIL },
      {
        term: "Adres dostawy",
        description: "Jan Kowalski ul. Testowa 1 m. 2 00-001 Warszawa Polska",
      },
    ])

    const text = textOf(markup)
    expect(text).toContain("Klawiatura ze snapshotu")
    expect(text).not.toContain("Produkt bieżący")
    for (const part of ["Układ: TKL", "Przełącznik: Brown", "Kolor: Czarny"])
      expect(text).toContain(part)
    expect(text).toContain("Ilość: 2")
    expect(text).toContain("19,99 zł / szt.")
    expect(text).toContain("Wartość produktów 39,98 zł")
    expect(text).toContain("Dostawa: Kurier 0,00 zł")
    expect(text).toContain("Razem 39,98 zł")
  })

  it("kończy się sekcją „Historia statusów” po „Podsumowaniu”, z wpisami od najstarszego, a zamówienie bez zmian statusu pokazuje „Brak historii statusów”", async () => {
    session.userId = userIds.owner
    const markup = await renderPage(NUMBERS.owned)

    expect(markup.indexOf("Podsumowanie")).toBeLessThan(markup.indexOf("Historia statusów"))
    expect(textOf(markup.slice(markup.indexOf("Historia statusów")))).toBe(
      "Historia statusów Oczekuje na płatność 01.07.2026, 12:05 Opłacone 02.07.2026, 10:30",
    )
    expect(markup).toMatch(/<ol[^>]*>[\s\S]*Oczekuje na płatność[\s\S]*Opłacone[\s\S]*<\/ol>/)

    const none = await renderPage(NUMBERS.invoiced)
    expect(textOf(none.slice(none.indexOf("Historia statusów")))).toBe(
      "Historia statusów Brak historii statusów",
    )
    expect(none).not.toContain("<ol")
  })

  it("zamówienie z fakturą ma wpis „Faktura” z NIP-em i adresem do faktury, a bez faktury go nie ma", async () => {
    session.userId = userIds.owner

    const invoiced = detailsOf(await renderPage(NUMBERS.invoiced))
    expect(invoiced.map((entry) => entry.term)).toEqual([
      "Numer zamówienia",
      "Data złożenia",
      "Status",
      "E-mail",
      "Adres dostawy",
      "Faktura",
    ])
    expect(invoiced.find((entry) => entry.term === "Faktura")!.description).toBe(
      "Acme Sp. z o.o. NIP: 1234563218 ul. Firmowa 5 lok. 7 30-001 Kraków Polska",
    )

    const plain = detailsOf(await renderPage(NUMBERS.owned))
    expect(plain.map((entry) => entry.term)).not.toContain("Faktura")
  })

  it("zamówienie z rekordem faktury pokazuje w sekcji „Faktura” numer, link pobrania i dane nabywcy", async () => {
    session.userId = userIds.owner
    const markup = await renderPage(NUMBERS.numbered)

    expect(detailsOf(markup).find((entry) => entry.term === "Faktura")!.description).toBe(
      "Numer faktury: FV/9003/0001 Pobierz fakturę (PDF) Acme Sp. z o.o. NIP: 1234563218 ul. Firmowa 5 lok. 7 30-001 Kraków Polska",
    )
    expect(markup).toMatch(
      new RegExp(
        `<a[^>]*href="/orders/${NUMBERS.numbered}/invoice"[^>]*>Pobierz fakturę \\(PDF\\)</a>`,
      ),
    )
  })

  it("odpowiada 404 dla cudzego zamówienia, zamówienia gościa i nieznanego numeru, także z cookie gościa pasującym do numeru", async () => {
    const expected = { digest: digestOf(() => notFound()) }

    session.userId = userIds.owner
    await expect(renderPage(NUMBERS.unknown)).rejects.toMatchObject(expected)
    await expect(renderPage(NUMBERS.foreign)).rejects.toMatchObject(expected)
    await expect(renderPage(NUMBERS.guest)).rejects.toMatchObject(expected)
    // Cookie zamówienia gościa nie daje dostępu: o dostępie decyduje tylko id użytkownika.
    cookieJar.value = signOrderCookie(
      NUMBERS.guest,
      Math.floor(Date.now() / 1000) + 3600,
      process.env.AUTH_SECRET!,
    )
    await expect(renderPage(NUMBERS.guest)).rejects.toMatchObject(expected)
  })

  it("przekierowuje na logowanie sesję bez id użytkownika, także z cookie gościa pasującym do zamówienia", async () => {
    cookieJar.value = signOrderCookie(
      NUMBERS.guest,
      Math.floor(Date.now() / 1000) + 3600,
      process.env.AUTH_SECRET!,
    )

    await expect(renderPage(NUMBERS.guest)).rejects.toMatchObject({
      digest: expect.stringContaining(
        `;/login?callbackUrl=${encodeURIComponent(`/account/orders/${NUMBERS.guest}`)};`,
      ),
    })
  })
})
