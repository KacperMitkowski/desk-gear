import { NextIntlClientProvider } from "next-intl"
import { createElement, type ComponentProps } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"

// Sesja (auth) i odświeżanie stron (next/cache) są mockowane: next-auth i magazyn renderowania Next nie działają w
// node-owym Vitest. Rola z sesji decyduje o odpowiedzi akcji, reszta (baza, serwis) jest prawdziwa.
type MockSession = { user: { id: string; role: "ADMIN" | "CUSTOMER" } } | null
const session = vi.hoisted(() => ({ value: null as MockSession }))
vi.mock("@/lib/auth/auth", () => ({
  auth: vi.fn(async () => session.value),
  signIn: vi.fn(),
  signOut: vi.fn(),
}))
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }))
// Komórka statusu (komponent kliencki) bierze `useRouter`, którego bez zamontowanego routera nie ma; `redirect` zostaje prawdziwy.
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({ refresh: vi.fn() }),
}))

import { revalidatePath } from "next/cache"

import { setReviewVisibilityAction } from "@/features/admin/actions/set-review-visibility.action"
import AdminReviewsPage from "@/app/admin/reviews/(list)/page"
import { findRatingsByProducts } from "@/features/reviews/repositories/review.repository"
import {
  createReview,
  deleteReview,
  getReviewsSectionData,
  listReviewsForAdmin,
  updateReview,
} from "@/features/reviews/services/review.service"
import { messages } from "@/i18n/messages"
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

  it("akcja admina ukrywa i przywraca opinię w bazie, a gościa i klienta odrzuca bez zmiany (R8, R11, R12)", async () => {
    const reviewId = (
      await prisma.review.findFirstOrThrow({
        where: { productId: mainProductId, rating: 4 },
        select: { id: true },
      })
    ).id
    const hiddenAtInDb = async () =>
      (await prisma.review.findUniqueOrThrow({ where: { id: reviewId } })).hiddenAt

    session.value = null
    expect(await setReviewVisibilityAction({ reviewId, hidden: true })).toMatchObject({
      status: "error",
      error: { type: "auth", message: "errors.UNAUTHORIZED" },
    })
    session.value = { user: { id: "customer-id", role: "CUSTOMER" } }
    expect(await setReviewVisibilityAction({ reviewId, hidden: true })).toMatchObject({
      status: "error",
      error: { type: "auth", message: "errors.FORBIDDEN" },
    })
    expect(await hiddenAtInDb()).toBeNull()
    expect(revalidatePath).not.toHaveBeenCalled()

    session.value = { user: { id: "admin-id", role: "ADMIN" } }
    const before = Date.now()
    expect(await setReviewVisibilityAction({ reviewId, hidden: true })).toEqual({
      status: "success",
      data: null,
    })
    const hiddenAt = await hiddenAtInDb()
    expect(hiddenAt?.getTime()).toBeGreaterThanOrEqual(before)
    expect((await getReviewsSectionData(mainProductId)).items.map((item) => item.rating)).toEqual([
      2,
    ])
    expect(revalidatePath).toHaveBeenCalledWith("/admin/reviews")
    expect(revalidatePath).toHaveBeenCalledWith("/products/[slug]", "page")
    expect(revalidatePath).toHaveBeenCalledWith("/products")

    expect(await setReviewVisibilityAction({ reviewId, hidden: false })).toEqual({
      status: "success",
      data: null,
    })
    expect(await hiddenAtInDb()).toBeNull()
    expect((await getReviewsSectionData(mainProductId)).items.map((item) => item.rating)).toEqual([
      4, 2,
    ])
  })

  describe("lista opinii w panelu admina (R2, R4-R6)", () => {
    // Dwie opinie z datami w 2099 leżą na szczycie listy obok opinii seeda i innych testów, więc test sprawdza tylko je.
    beforeAll(async () => {
      const authors = await prisma.user.findMany({
        where: { email: { in: [2, 3].map((i) => `${EMAIL_PREFIX}${i}${EMAIL_DOMAIN}`) } },
        select: { id: true, email: true },
      })
      const idOf = (i: number) =>
        authors.find((u) => u.email === `${EMAIL_PREFIX}${i}${EMAIL_DOMAIN}`)!.id
      await prisma.review.createMany({
        data: [
          {
            userId: idOf(3),
            productId: mainProductId,
            rating: 3,
            text: "Widoczna opinia z przyszłości.",
            createdAt: new Date("2099-03-02T10:00:00Z"),
          },
          {
            userId: idOf(2),
            productId: hiddenOnlyProductId,
            rating: 1,
            text: "Ukryta opinia z przyszłości.",
            createdAt: new Date("2099-03-01T10:00:00Z"),
            hiddenAt: new Date("2099-03-05T22:30:00Z"),
          },
        ],
      })
    })

    // Komponenty klienckie strony (paginacja) używają useTranslations: w aplikacji kontekst daje provider z layoutu.
    const render = async (searchParams: Record<string, string> = {}) => {
      type ProviderProps = ComponentProps<typeof NextIntlClientProvider>
      const props: Omit<ProviderProps, "children"> = {
        locale: "pl",
        timeZone: "Europe/Warsaw",
        messages: messages as never,
      }
      return renderToStaticMarkup(
        createElement(
          NextIntlClientProvider,
          props as ProviderProps,
          await AdminReviewsPage({ searchParams: Promise.resolve(searchParams) }),
        ),
      )
    }

    it("zwraca opinie wszystkich produktów, ukryte też, z produktem i e-mailem autora, a strona pokazuje je w tabeli", async () => {
      const { items } = await listReviewsForAdmin({ page: 1, visibility: "all" })
      expect(items.slice(0, 2)).toEqual([
        expect.objectContaining({
          productName: "main",
          productSlug: `${PRODUCT_SLUG_PREFIX}main`,
          rating: 3,
          text: "Widoczna opinia z przyszłości.",
          authorEmail: `${EMAIL_PREFIX}3${EMAIL_DOMAIN}`,
          hiddenAt: null,
        }),
        expect.objectContaining({
          productName: "hidden-only",
          productSlug: `${PRODUCT_SLUG_PREFIX}hidden-only`,
          rating: 1,
          authorEmail: `${EMAIL_PREFIX}2${EMAIL_DOMAIN}`,
          hiddenAt: new Date("2099-03-05T22:30:00Z"),
        }),
      ])

      const markup = await render()
      expect(markup).toContain("<table")
      expect(markup).toContain(`href="/products/${PRODUCT_SLUG_PREFIX}hidden-only"`)
      expect(markup).toContain(`${EMAIL_PREFIX}3${EMAIL_DOMAIN}`)
      expect(markup).toContain("Widoczna")
      expect(markup).toContain("Ukryta")
      expect(markup).toContain("od 05.03.2099, 23:30")
    })

    it("strona za ostatnią przekierowuje na adres ostatniej strony, a błędna pokazuje stronę 1", async () => {
      const { pageCount } = await listReviewsForAdmin({ page: 1, visibility: "all" })
      const lastHref = pageCount > 1 ? `/admin/reviews?page=${pageCount}` : "/admin/reviews"

      await expect(render({ page: String(pageCount + 5) })).rejects.toMatchObject({
        digest: expect.stringContaining(`;${lastHref};`),
      })
      expect(await render({ page: "abc" })).toContain("<table")
    })

    it("filtr widoczności zawęża zapytanie po `hiddenAt` i liczbę, a strona zaznacza wybór i niesie go w adresach", async () => {
      const visible = await listReviewsForAdmin({ page: 1, visibility: "visible" })
      const hidden = await listReviewsForAdmin({ page: 1, visibility: "hidden" })
      const all = await listReviewsForAdmin({ page: 1, visibility: "all" })
      const unknown = await listReviewsForAdmin({ page: 1, visibility: "bogus" as never })

      expect(visible.items.length).toBeGreaterThan(0)
      expect(visible.items.every((item) => item.hiddenAt === null)).toBe(true)
      expect(hidden.items.length).toBeGreaterThan(0)
      expect(hidden.items.every((item) => item.hiddenAt !== null)).toBe(true)
      expect(visible.total).toBe(await prisma.review.count({ where: { hiddenAt: null } }))
      expect(hidden.total).toBe(await prisma.review.count({ where: { hiddenAt: { not: null } } }))
      expect(all.total).toBe(visible.total + hidden.total)
      expect(unknown.total).toBe(all.total)

      const markup = await render({ visibility: "hidden" })
      expect(markup).toContain("Ukryta opinia z przyszłości.")
      expect(markup).not.toContain("Widoczna opinia z przyszłości.")
      expect(markup).toMatch(
        /href="\/admin\/reviews\?visibility=hidden"[^>]*aria-current="page"|aria-current="page"[^>]*href="\/admin\/reviews\?visibility=hidden"/,
      )
      expect(markup).toContain('href="/admin/reviews"')
      expect(markup).toContain('href="/admin/reviews?visibility=visible"')

      const lastHiddenHref =
        hidden.pageCount > 1
          ? `/admin/reviews?visibility=hidden&page=${hidden.pageCount}`
          : "/admin/reviews?visibility=hidden"
      await expect(
        render({ visibility: "hidden", page: String(hidden.pageCount + 5) }),
      ).rejects.toMatchObject({ digest: expect.stringContaining(`;${lastHiddenHref};`) })
    })
  })
})
