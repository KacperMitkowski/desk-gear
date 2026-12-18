import { NextIntlClientProvider } from "next-intl"
import { createElement, type ComponentProps } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

// Realna baza (Prisma → DATABASE_URL), bez mockowania Prismy. Sesja (auth) jest mockowana jak w
// account-orders: next-auth nie działa w node-owym Vitest.
const session = vi.hoisted(() => ({ userId: null as string | null }))
vi.mock("@/lib/auth/auth", () => ({
  auth: vi.fn(async () => (session.userId ? { user: { id: session.userId } } : null)),
  signIn: vi.fn(),
  signOut: vi.fn(),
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

import AccountWishlistPage, { generateMetadata } from "@/app/account/wishlist/page"
import { messages } from "@/i18n/messages"
import { prisma } from "@/lib/db/prisma"

const CATEGORY_SLUG = "account-wishlist"
const PRODUCT_SLUG_PREFIX = "account-wishlist-"
const EMAILS = {
  owner: "account-wishlist-owner@desk-gear.test",
  other: "account-wishlist-other@desk-gear.test",
  empty: "account-wishlist-empty@desk-gear.test",
}
const ATTRS = { categoryType: "keyboard", layout: "TKL", switch: "Brown", color: "Czarny" }

const userIds = { owner: "", other: "", empty: "" }
const productIds = {
  available: "",
  nostock: "",
  inactive: "",
  novariants: "",
  foreign: "",
}
let categoryId: string

async function purgeTestData() {
  await prisma.user.deleteMany({ where: { email: { in: Object.values(EMAILS) } } })
  await prisma.product.deleteMany({ where: { slug: { startsWith: PRODUCT_SLUG_PREFIX } } })
}

async function createProduct(
  key: keyof typeof productIds,
  options: { isActive: boolean; variants: { price: string; stock: number }[]; image?: boolean },
) {
  const product = await prisma.product.create({
    data: {
      slug: `${PRODUCT_SLUG_PREFIX}${key}`,
      name: `Produkt ${key}`,
      description: "Opis.",
      categoryId,
      isActive: options.isActive,
      variants: {
        create: options.variants.map((v, i) => ({
          sku: `ACCOUNT-WISHLIST-${key}-${i}`,
          attributes: ATTRS,
          priceGross: v.price,
          stockQuantity: v.stock,
        })),
      },
      images: options.image
        ? {
            create: [
              { path: `/images/${key}-primary.jpg`, alt: `Zdjecie ${key}`, isPrimary: true },
              { path: `/images/${key}-second.jpg`, alt: "Drugie", position: 1 },
            ],
          }
        : undefined,
    },
  })
  productIds[key] = product.id
}

// Lista to komponent kliencki z useTranslations: w aplikacji kontekst daje provider z layoutu, tu go podajemy.
async function render() {
  type ProviderProps = ComponentProps<typeof NextIntlClientProvider>
  const props: Omit<ProviderProps, "children"> = {
    locale: "pl",
    timeZone: "Europe/Warsaw",
    messages: messages as never,
  }
  return renderToStaticMarkup(
    createElement(NextIntlClientProvider, props as ProviderProps, await AccountWishlistPage()),
  )
}

// Pozycje listy w kolejności na stronie: każda `<li>` osobno.
function itemsOf(markup: string) {
  return markup.split("<li ").slice(1)
}

beforeAll(async () => {
  await purgeTestData()
  await prisma.category.deleteMany({ where: { slug: CATEGORY_SLUG } })
  categoryId = (
    await prisma.category.create({ data: { slug: CATEGORY_SLUG, name: "Account wishlist" } })
  ).id

  const hash = "test-not-a-real-hash"
  userIds.owner = (
    await prisma.user.create({ data: { email: EMAILS.owner, passwordHash: hash } })
  ).id
  userIds.other = (
    await prisma.user.create({ data: { email: EMAILS.other, passwordHash: hash } })
  ).id
  userIds.empty = (
    await prisma.user.create({ data: { email: EMAILS.empty, passwordHash: hash } })
  ).id

  // Dwa warianty: „od” bierze najtańszy, niezależnie od kolejności.
  await createProduct("available", {
    isActive: true,
    image: true,
    variants: [
      { price: "120.00", stock: 3 },
      { price: "99.50", stock: 1 },
    ],
  })
  await createProduct("nostock", { isActive: true, variants: [{ price: "45.00", stock: 0 }] })
  await createProduct("inactive", {
    isActive: false,
    image: true,
    variants: [{ price: "30.00", stock: 5 }],
  })
  await createProduct("novariants", { isActive: true, variants: [] })
  await createProduct("foreign", { isActive: true, variants: [{ price: "10.00", stock: 1 }] })

  // Wstawione poza kolejnością: od ostatnio dodanej to inactive, available, novariants, nostock.
  const at = (iso: string) => new Date(iso)
  await prisma.wishlistItem.createMany({
    data: [
      {
        userId: userIds.owner,
        productId: productIds.available,
        createdAt: at("2026-03-02T10:00:00Z"),
      },
      {
        userId: userIds.owner,
        productId: productIds.nostock,
        createdAt: at("2026-01-01T10:00:00Z"),
      },
      {
        userId: userIds.owner,
        productId: productIds.inactive,
        createdAt: at("2026-04-01T10:00:00Z"),
      },
      {
        userId: userIds.owner,
        productId: productIds.novariants,
        createdAt: at("2026-02-01T10:00:00Z"),
      },
      {
        userId: userIds.other,
        productId: productIds.foreign,
        createdAt: at("2026-05-01T10:00:00Z"),
      },
    ],
  })
})

beforeEach(() => {
  session.userId = null
})

afterAll(async () => {
  await purgeTestData()
  await prisma.category.deleteMany({ where: { slug: CATEGORY_SLUG } })
  await prisma.$disconnect()
})

describe("strona /account/wishlist", () => {
  it("pokazuje tylko pozycje zalogowanego, od ostatnio dodanej, z dostępnością wyliczoną jak na liście produktów", async () => {
    session.userId = userIds.owner

    const markup = await render()

    expect((await generateMetadata()).title).toBe("Lista życzeń | DeskGear")
    expect(markup).toMatch(/<h1[^>]*>Lista życzeń<\/h1>/)
    const items = itemsOf(markup)
    expect(items.map((item) => /Produkt (\w+)/.exec(item)?.[1])).toEqual([
      "inactive",
      "available",
      "novariants",
      "nostock",
    ])
    expect(markup).not.toContain("Produkt foreign")
    // Bez dodawania do koszyka i bez liczby pozycji w nagłówku.
    expect(markup).not.toMatch(/koszyk/i)

    const [inactive, available, novariants, nostock] = items
    // R2: zdjęcie główne, nazwa, cena „od” najtańszego wariantu, link do produktu i „Usuń”.
    expect(available).toContain("available-primary.jpg")
    expect(available).not.toContain("available-second.jpg")
    expect(available).toContain("Produkt available")
    expect(available).toContain("od 99,50")
    expect(available).toContain('href="/products/account-wishlist-available"')
    expect(available).toContain("Usuń")
    expect(available).not.toContain("Niedostępny")
    // R5.1: wyłączony i bez wariantów: nazwa, etykieta i „Usuń”, bez ceny i linku.
    expect(inactive).toContain("inactive-primary.jpg")
    for (const unavailable of [inactive, novariants]) {
      expect(unavailable).toContain("Niedostępny")
      expect(unavailable).toContain("Usuń")
      expect(unavailable).not.toContain("od ")
      expect(unavailable).not.toContain("<a ")
    }
    // R5.2: brak stanu magazynowego wygląda jak produkt dostępny.
    expect(nostock).toContain("od 45,00")
    expect(nostock).toContain('href="/products/account-wishlist-nostock"')
    expect(nostock).not.toContain("Niedostępny")
  })

  it("pokazuje użytkownikowi bez pozycji stan pusty z linkiem do produktów", async () => {
    session.userId = userIds.empty

    const markup = await render()

    expect(markup).toContain("Twoja lista życzeń jest pusta")
    expect(markup).toContain('href="/products"')
    expect(itemsOf(markup)).toHaveLength(0)
  })

  it("przekierowuje sesję bez id użytkownika na logowanie z powrotem na listę życzeń", async () => {
    await expect(AccountWishlistPage()).rejects.toMatchObject({
      digest: expect.stringContaining(
        `;/login?callbackUrl=${encodeURIComponent("/account/wishlist")};`,
      ),
    })
  })
})
