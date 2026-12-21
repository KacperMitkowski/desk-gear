import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { findRatingsByProducts } from "@/features/reviews/repositories/review.repository"
import {
  createReview,
  deleteReview,
  getReviewsSectionData,
  updateReview,
} from "@/features/reviews/services/review.service"
import { prisma } from "@/lib/db/prisma"

// Ukryte opinie na prawdziwej bazie (R12-R15): zapytania sklepu pomijają opinię z `hiddenAt` i znów ją widzą po
// przywróceniu, a autor ukrytej opinii dostaje ją ze znacznikiem, nie napisze drugiej, a edycja zostawia ją
// ukrytą. Dane własne testu, sprzątane przed i po.

const CATEGORY_SLUG = "review-moderation"
const PRODUCT_SLUG_PREFIX = "review-moderation-"
const EMAIL_PREFIX = "review-moderation-"
const EMAIL_DOMAIN = "@desk-gear.test"
const ATTRS = { categoryType: "keyboard", layout: "TKL", switch: "Brown", color: "Czarny" }

let mainProductId: string
let hiddenOnlyProductId: string
// Oceny opinii głównego produktu: 5, 4, 2 (od najnowszej); opinia z oceną 2 jest ukrywana w teście.
let hideTargetId: string

async function purgeTestData() {
  await prisma.user.deleteMany({ where: { email: { startsWith: EMAIL_PREFIX } } })
  await prisma.product.deleteMany({ where: { slug: { startsWith: PRODUCT_SLUG_PREFIX } } })
}

async function createProduct(slug: string, categoryId: string) {
  return prisma.product.create({
    data: {
      slug: `${PRODUCT_SLUG_PREFIX}${slug}`,
      name: slug,
      description: "Opis.",
      categoryId,
      variants: {
        create: [
          { sku: `REVIEW-MOD-${slug}`, attributes: ATTRS, priceGross: "99", stockQuantity: 5 },
        ],
      },
    },
  })
}

beforeAll(async () => {
  await purgeTestData()
  await prisma.category.deleteMany({ where: { slug: CATEGORY_SLUG } })
  const categoryId = (
    await prisma.category.create({ data: { slug: CATEGORY_SLUG, name: "Review moderation" } })
  ).id
  mainProductId = (await createProduct("main", categoryId)).id
  hiddenOnlyProductId = (await createProduct("hidden-only", categoryId)).id

  await prisma.user.createMany({
    data: Array.from({ length: 4 }, (_, i) => ({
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

  await prisma.review.createMany({
    data: [
      {
        userId: userAt(0),
        productId: mainProductId,
        rating: 5,
        text: "Pierwsza opinia o klawiaturze.",
        createdAt: new Date(Date.UTC(2026, 0, 3)),
      },
      {
        userId: userAt(1),
        productId: mainProductId,
        rating: 4,
        text: "Druga opinia o klawiaturze.",
        createdAt: new Date(Date.UTC(2026, 0, 2)),
      },
      {
        userId: userAt(2),
        productId: mainProductId,
        rating: 2,
        text: "Trzecia opinia o klawiaturze.",
        createdAt: new Date(Date.UTC(2026, 0, 1)),
      },
      {
        userId: userAt(0),
        productId: hiddenOnlyProductId,
        rating: 1,
        text: "Ukryta opinia o klawiaturze.",
        createdAt: new Date(Date.UTC(2026, 0, 1)),
        hiddenAt: new Date(Date.UTC(2026, 0, 5)),
      },
      {
        userId: userAt(1),
        productId: hiddenOnlyProductId,
        rating: 3,
        text: "Też ukryta opinia o klawiaturze.",
        createdAt: new Date(Date.UTC(2026, 0, 2)),
        hiddenAt: new Date(Date.UTC(2026, 0, 5)),
      },
    ],
  })
  hideTargetId = (
    await prisma.review.findFirstOrThrow({
      where: { productId: mainProductId, rating: 2 },
      select: { id: true },
    })
  ).id
})

afterAll(async () => {
  await purgeTestData()
  await prisma.category.deleteMany({ where: { slug: CATEGORY_SLUG } })
  await prisma.$disconnect()
})

describe("opinie ukryte przez moderację", () => {
  it("lista, średnia i liczba pomijają ukrytą opinię i wracają do niej po przywróceniu (R12.1-R12.3)", async () => {
    // Wszystkie widoczne: średnia (5 + 4 + 2) / 3, a produkt z samymi ukrytymi opiniami nie ma wpisu.
    const before = await getReviewsSectionData(mainProductId)
    expect(before.items.map((item) => item.text)).toEqual([
      "Pierwsza opinia o klawiaturze.",
      "Druga opinia o klawiaturze.",
      "Trzecia opinia o klawiaturze.",
    ])
    expect(before.total).toBe(3)
    expect(before.rating?.count).toBe(3)
    expect(before.rating?.average).toBeCloseTo(11 / 3, 10)

    // Ukrycie jednej opinii: znika z listy, z liczby stron i ze średniej (5 + 4) / 2.
    await prisma.review.update({ where: { id: hideTargetId }, data: { hiddenAt: new Date() } })
    const hidden = await getReviewsSectionData(mainProductId)
    expect(hidden.items.map((item) => item.text)).toEqual([
      "Pierwsza opinia o klawiaturze.",
      "Druga opinia o klawiaturze.",
    ])
    expect(hidden.total).toBe(2)
    expect(hidden.rating).toEqual({ average: 4.5, count: 2 })

    // Zapytanie o kilka produktów: ukryte nie liczą się, produkt z samymi ukrytymi nie ma wpisu.
    const ratings = await findRatingsByProducts([mainProductId, hiddenOnlyProductId])
    expect([...ratings.keys()]).toEqual([mainProductId])
    expect(ratings.get(mainProductId)).toEqual({ average: 4.5, count: 2 })
    expect((await getReviewsSectionData(hiddenOnlyProductId)).rating).toBeNull()

    // Przywrócenie: opinia wraca na listę i do średniej.
    await prisma.review.update({ where: { id: hideTargetId }, data: { hiddenAt: null } })
    const restored = await getReviewsSectionData(mainProductId)
    expect(restored.items.map((item) => item.text)).toEqual([
      "Pierwsza opinia o klawiaturze.",
      "Druga opinia o klawiaturze.",
      "Trzecia opinia o klawiaturze.",
    ])
    expect(restored.total).toBe(3)
    expect(restored.rating?.count).toBe(3)
    expect(restored.rating?.average).toBeCloseTo(11 / 3, 10)
  })

  it("autor ukrytej opinii dostaje ją z `hiddenAt`, nie napisze drugiej, a edycja zostawia ją ukrytą (R13-R15)", async () => {
    const author = await prisma.user.findUniqueOrThrow({
      where: { email: `${EMAIL_PREFIX}0${EMAIL_DOMAIN}` },
      select: { id: true },
    })
    const viewer = { id: author.id, role: "CUSTOMER" } as const
    const slug = `${PRODUCT_SLUG_PREFIX}hidden-only`
    const hiddenAt = new Date(Date.UTC(2026, 0, 5))

    const data = await getReviewsSectionData(hiddenOnlyProductId, undefined, viewer)
    expect(data.viewer).toMatchObject({
      status: "has-review",
      review: { text: "Ukryta opinia o klawiaturze.", rating: 1, hiddenAt },
    })

    await expect(
      createReview(viewer, { productSlug: slug, rating: 5, text: "Druga opinia o klawiaturze." }),
    ).rejects.toMatchObject({ code: "REVIEW_ALREADY_EXISTS" })
    expect(
      await prisma.review.count({ where: { userId: author.id, productId: hiddenOnlyProductId } }),
    ).toBe(1)

    await updateReview(viewer, { productSlug: slug, rating: 4, text: "Poprawiona ukryta opinia." })
    const edited = await prisma.review.findFirstOrThrow({
      where: { userId: author.id, productId: hiddenOnlyProductId },
    })
    expect(edited).toMatchObject({ rating: 4, text: "Poprawiona ukryta opinia.", hiddenAt })
  })

  it("autor nie usunie ukrytej opinii, a widoczną usunie (R17)", async () => {
    const author = await prisma.user.findUniqueOrThrow({
      where: { email: `${EMAIL_PREFIX}0${EMAIL_DOMAIN}` },
      select: { id: true },
    })
    const viewer = { id: author.id, role: "CUSTOMER" } as const

    await expect(
      deleteReview(viewer, { productSlug: `${PRODUCT_SLUG_PREFIX}hidden-only` }),
    ).rejects.toMatchObject({ code: "REVIEW_HIDDEN_BY_MODERATION" })
    expect(
      await prisma.review.count({ where: { userId: author.id, productId: hiddenOnlyProductId } }),
    ).toBe(1)

    await deleteReview(viewer, { productSlug: `${PRODUCT_SLUG_PREFIX}main` })
    expect(
      await prisma.review.count({ where: { userId: author.id, productId: mainProductId } }),
    ).toBe(0)
  })
})
