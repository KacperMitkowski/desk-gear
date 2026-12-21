import { afterAll, beforeAll, describe, expect, it } from "vitest"

import {
  findRatingsByProducts,
  hasDeliveredOrderWithProduct,
} from "@/features/reviews/repositories/review.repository"
import { getReviewsSectionData } from "@/features/reviews/services/review.service"
import { prisma } from "@/lib/db/prisma"

// Zapytania sekcji opinii produktu na prawdziwej bazie (R1, R8, R11, R13, R14): kolejność, wycinek strony, opinie
// tylko tego produktu, tekst bez zmian, brak pól autora, pominięcie własnej opinii i uprawnienie z zamówień.
// Dane własne testu, sprzątane przed i po.

const CATEGORY_SLUG = "review-list"
const PRODUCT_SLUG_PREFIX = "review-list-"
const EMAIL_PREFIX = "review-list-"
const EMAIL_DOMAIN = "@desk-gear.test"
const ORDER_NUMBER_PREFIX = "RL-ORD-"
const ADDRESS = {
  fullName: "Jan Kowalski",
  line1: "ul. Testowa 1",
  city: "Warszawa",
  postalCode: "00-001",
  country: "Polska",
}
const ATTRS = { categoryType: "keyboard", layout: "TKL", switch: "Brown", color: "Czarny" }
const REVIEW_COUNT = 13

// Teksty w obu językach i z odstępami na brzegach: tekst wraca dokładnie taki, jak zapisano (R14).
const PADDED_TEXT = "  Świetna klawiatura!\nDziała cicho i pewnie.  "
const ENGLISH_TEXT = "Great keyboard, quiet and solid."

let categoryId: string
let productId: string
let otherProductId: string
let emptyProductId: string
let secondVariantId: string
const buyers = {
  delivered: "",
  guestOrder: "",
  paidOnly: "",
  noOrders: "",
}

async function purgeTestData() {
  // Zamówienia najpierw: pozycje zamówień trzymają warianty produktów, a kasowanie użytkownika tylko zeruje userId.
  await prisma.order.deleteMany({ where: { orderNumber: { startsWith: ORDER_NUMBER_PREFIX } } })
  await prisma.user.deleteMany({ where: { email: { startsWith: EMAIL_PREFIX } } })
  await prisma.product.deleteMany({ where: { slug: { startsWith: PRODUCT_SLUG_PREFIX } } })
}

async function createProduct(slug: string) {
  return prisma.product.create({
    data: {
      slug: `${PRODUCT_SLUG_PREFIX}${slug}`,
      name: slug,
      description: "Opis.",
      categoryId,
      variants: {
        create: [
          { sku: `REVIEW-LIST-${slug}`, attributes: ATTRS, priceGross: "99", stockQuantity: 5 },
        ],
      },
    },
  })
}

// Opinia i-ta ma datę o i dni późniejszą od pierwszej, a wstawiamy je od najnowszej, więc kolejność wstawienia
// nie jest kolejnością dat.
function createdAt(index: number) {
  return new Date(Date.UTC(2026, 0, 1 + index, 10))
}

function textOf(index: number) {
  if (index === REVIEW_COUNT - 1) return PADDED_TEXT
  if (index === REVIEW_COUNT - 2) return ENGLISH_TEXT
  return `Opinia numer ${index} o klawiaturze.`
}

beforeAll(async () => {
  await purgeTestData()
  await prisma.category.deleteMany({ where: { slug: CATEGORY_SLUG } })
  categoryId = (
    await prisma.category.create({ data: { slug: CATEGORY_SLUG, name: "Review list" } })
  ).id
  productId = (await createProduct("main")).id
  otherProductId = (await createProduct("other")).id
  emptyProductId = (await createProduct("empty")).id

  await prisma.user.createMany({
    data: Array.from({ length: REVIEW_COUNT }, (_, i) => ({
      email: `${EMAIL_PREFIX}${i}${EMAIL_DOMAIN}`,
      passwordHash: "test-not-a-real-hash",
    })),
  })
  const users = await prisma.user.findMany({
    where: { email: { startsWith: EMAIL_PREFIX } },
    select: { id: true, email: true },
  })
  const userAt = (i: number) =>
    users.find((u) => u.email === `${EMAIL_PREFIX}${i}${EMAIL_DOMAIN}`)!.id

  const indexes = Array.from({ length: REVIEW_COUNT }, (_, i) => REVIEW_COUNT - 1 - i)
  await prisma.review.createMany({
    data: [
      ...indexes.map((i) => ({
        userId: userAt(i),
        productId,
        rating: (i % 5) + 1,
        text: textOf(i),
        createdAt: createdAt(i),
      })),
      {
        userId: userAt(0),
        productId: otherProductId,
        rating: 1,
        text: "Opinia o innym produkcie.",
        createdAt: createdAt(50),
      },
    ],
  })

  // Uprawnienie (R1): wariant drugi produktu głównego, a zamówienia różnych kupujących.
  const mainVariant = await prisma.productVariant.findFirstOrThrow({ where: { productId } })
  secondVariantId = (
    await prisma.productVariant.create({
      data: {
        productId,
        sku: "REVIEW-LIST-main-2",
        attributes: ATTRS,
        priceGross: "109",
        stockQuantity: 5,
      },
    })
  ).id
  const otherVariant = await prisma.productVariant.findFirstOrThrow({
    where: { productId: otherProductId },
  })
  for (const key of Object.keys(buyers) as (keyof typeof buyers)[]) {
    buyers[key] = (
      await prisma.user.create({
        data: {
          email: `${EMAIL_PREFIX}${key}${EMAIL_DOMAIN}`,
          passwordHash: "test-not-a-real-hash",
        },
      })
    ).id
  }
  await createOrder("1", buyers.delivered, "DELIVERED", secondVariantId)
  // D1: zamówienie gościa z tym samym e-mailem, co konto guestOrder, nie daje mu uprawnienia.
  await createOrder(
    "2",
    null,
    "DELIVERED",
    mainVariant.id,
    `${EMAIL_PREFIX}guestOrder${EMAIL_DOMAIN}`,
  )
  await createOrder("3", buyers.paidOnly, "PAID", mainVariant.id)
  await createOrder("4", buyers.noOrders, "DELIVERED", otherVariant.id)
})

async function createOrder(
  orderNumber: string,
  userId: string | null,
  status: "PAID" | "DELIVERED",
  variantId: string,
  email = `${EMAIL_PREFIX}shared${EMAIL_DOMAIN}`,
) {
  await prisma.order.create({
    data: {
      orderNumber: `${ORDER_NUMBER_PREFIX}${orderNumber}`,
      userId,
      email,
      status,
      subtotal: "99.00",
      shipping: "0.00",
      total: "99.00",
      shippingMethod: "COURIER",
      shippingAddress: ADDRESS,
      items: {
        create: [
          {
            variantId,
            quantity: 1,
            unitPrice: "99.00",
            productNameSnapshot: "main",
            variantAttributesSnapshot: ATTRS,
          },
        ],
      },
    },
  })
}

afterAll(async () => {
  await purgeTestData()
  await prisma.category.deleteMany({ where: { slug: CATEGORY_SLUG } })
  await prisma.$disconnect()
})

describe("getReviewsSectionData", () => {
  it("zwraca opinie produktu od najnowszej po 10 na stronę, z tekstem bez zmian i bez danych autora", async () => {
    const first = await getReviewsSectionData(productId)
    const second = await getReviewsSectionData(productId, "2")

    // Strona 1: 10 najnowszych (indeksy 12..3), opinii innego produktu (najnowszej z dat) nie ma.
    expect(first).toMatchObject({ total: REVIEW_COUNT, page: 1, pageCount: 2 })
    expect(first.items.map((item) => item.createdAt)).toEqual(
      Array.from({ length: 10 }, (_, k) => createdAt(REVIEW_COUNT - 1 - k)),
    )
    expect(first.items.map((item) => item.text)).not.toContain("Opinia o innym produkcie.")
    // R14: tekst z odstępami na brzegach i angielski wracają dokładnie takie, jak zapisano.
    expect(first.items[0]?.text).toBe(PADDED_TEXT)
    expect(first.items[1]?.text).toBe(ENGLISH_TEXT)
    // R13: lista niesie tylko ocenę, tekst i datę (z id), bez pól autora.
    expect(Object.keys(first.items[0] ?? {}).sort()).toEqual(["createdAt", "id", "rating", "text"])

    // Strona 2: trzy najstarsze (indeksy 2..0).
    expect(second).toMatchObject({ total: REVIEW_COUNT, page: 2, pageCount: 2 })
    expect(second.items.map((item) => item.createdAt)).toEqual([
      createdAt(2),
      createdAt(1),
      createdAt(0),
    ])
  })
})

describe("zapytania widza sekcji opinii", () => {
  it("uprawnienie liczy tylko własne dostarczone zamówienie z dowolnym wariantem produktu", async () => {
    // Własne DELIVERED z drugim wariantem: tak. Zamówienie gościa z tym samym e-mailem (userId null), własne
    // zamówienie nie DELIVERED i dostarczone zamówienie innego produktu: nie (R1, D1).
    expect(await hasDeliveredOrderWithProduct(buyers.delivered, productId)).toBe(true)
    expect(await hasDeliveredOrderWithProduct(buyers.guestOrder, productId)).toBe(false)
    expect(await hasDeliveredOrderWithProduct(buyers.paidOnly, productId)).toBe(false)
    expect(await hasDeliveredOrderWithProduct(buyers.noOrders, productId)).toBe(false)
    expect(await hasDeliveredOrderWithProduct(buyers.delivered, otherProductId)).toBe(false)
  })

  it("lista pomija własną opinię widza, a zapytanie o nią ją zwraca (R8)", async () => {
    const author = await prisma.user.findUniqueOrThrow({
      where: { email: `${EMAIL_PREFIX}5${EMAIL_DOMAIN}` },
    })

    const data = await getReviewsSectionData(productId, undefined, {
      id: author.id,
      role: "CUSTOMER",
    })

    // Opinia numer 5 (data createdAt(5)) nie jest na liście, reszta jest, a widz dostaje ją osobno.
    expect(data.total).toBe(REVIEW_COUNT - 1)
    expect(data.items).toHaveLength(10)
    expect(data.items.map((item) => item.createdAt)).not.toContainEqual(createdAt(5))
    expect(data.viewer).toMatchObject({
      status: "has-review",
      review: { createdAt: createdAt(5), text: textOf(5), rating: 1 },
    })

    // Użytkownik bez opinii dostaje całą listę i stan zależny od zamówień.
    const buyer = await getReviewsSectionData(productId, undefined, {
      id: buyers.delivered,
      role: "CUSTOMER",
    })
    expect(buyer.total).toBe(REVIEW_COUNT)
    expect(buyer.viewer).toEqual({ status: "eligible" })
  })
})

describe("średnia i liczba opinii produktu", () => {
  it("jedno zapytanie grupujące daje średnią i liczbę wszystkich opinii każdego produktu, a produkt bez opinii nie ma wpisu (R10, R11, D7)", async () => {
    const author = await prisma.user.findUniqueOrThrow({
      where: { email: `${EMAIL_PREFIX}5${EMAIL_DOMAIN}` },
    })

    const ratings = await findRatingsByProducts([productId, otherProductId, emptyProductId])
    // Oceny 13 opinii głównego produktu to (i % 5) + 1 dla i = 0..12: ich suma to 36, więc średnia 36/13.
    expect([...ratings.keys()].sort()).toEqual([productId, otherProductId].sort())
    expect(ratings.get(productId)?.count).toBe(REVIEW_COUNT)
    expect(ratings.get(productId)?.average).toBeCloseTo(36 / 13, 10)
    expect(ratings.get(otherProductId)).toEqual({ average: 1, count: 1 })

    // Dane sekcji liczą opinię widza do średniej i liczby, choć lista jej nie ma (D6), a pusty produkt nie ma nic.
    const own = await getReviewsSectionData(productId, undefined, {
      id: author.id,
      role: "CUSTOMER",
    })
    expect(own.total).toBe(REVIEW_COUNT - 1)
    expect(own.rating?.count).toBe(REVIEW_COUNT)
    expect(own.rating?.average).toBeCloseTo(36 / 13, 10)
    expect((await getReviewsSectionData(emptyProductId)).rating).toBeNull()
  })
})
