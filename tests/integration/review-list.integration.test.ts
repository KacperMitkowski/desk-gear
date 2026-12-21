import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { getReviewsSectionData } from "@/features/reviews/services/review.service"
import { prisma } from "@/lib/db/prisma"

// Zapytanie o opinie produktu na prawdziwej bazie (R11, R13, R14): kolejność, wycinek strony, opinie tylko
// tego produktu, tekst bez zmian i brak pól autora. Dane własne testu, sprzątane przed i po.

const CATEGORY_SLUG = "review-list"
const PRODUCT_SLUG_PREFIX = "review-list-"
const EMAIL_PREFIX = "review-list-"
const EMAIL_DOMAIN = "@desk-gear.test"
const ATTRS = { categoryType: "keyboard", layout: "TKL", switch: "Brown", color: "Czarny" }
const REVIEW_COUNT = 13

// Teksty w obu językach i z odstępami na brzegach: tekst wraca dokładnie taki, jak zapisano (R14).
const PADDED_TEXT = "  Świetna klawiatura!\nDziała cicho i pewnie.  "
const ENGLISH_TEXT = "Great keyboard, quiet and solid."

let categoryId: string
let productId: string
let otherProductId: string

async function purgeTestData() {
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
})

afterAll(async () => {
  await purgeTestData()
  await prisma.category.deleteMany({ where: { slug: CATEGORY_SLUG } })
  await prisma.$disconnect()
})

describe("getReviewsSectionData", () => {
  it("zwraca opinie produktu od najnowszej po 10 na stronę, z tekstem bez zmian i bez danych autora, a stronę spoza zakresu sprowadza do istniejącej", async () => {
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

    // Strona błędna to pierwsza, strona za ostatnią to ostatnia; produkt bez opinii ma pustą pierwszą stronę.
    const invalid = await getReviewsSectionData(productId, "abc")
    const beyond = await getReviewsSectionData(productId, "99")

    expect(invalid.page).toBe(1)
    expect(invalid.items).toHaveLength(10)
    expect(beyond.page).toBe(2)
    expect(beyond.items).toHaveLength(3)

    const empty = await prisma.product.create({
      data: {
        slug: `${PRODUCT_SLUG_PREFIX}empty`,
        name: "empty",
        description: "Opis.",
        categoryId,
      },
    })

    expect(await getReviewsSectionData(empty.id)).toEqual({
      items: [],
      total: 0,
      page: 1,
      pageCount: 1,
    })
  })
})
