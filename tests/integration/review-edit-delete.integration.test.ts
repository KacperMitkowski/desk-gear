import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"

// Realna baza (Prisma → DATABASE_URL). Sesja (auth) jest mockowana: next-auth nie działa w node-owym Vitest.
type MockSession = { user: { id: string; role: "ADMIN" | "CUSTOMER" } } | null
const session = vi.hoisted(() => ({ value: null as MockSession }))
vi.mock("@/lib/auth/auth", () => ({
  auth: vi.fn(async () => session.value),
  signIn: vi.fn(),
  signOut: vi.fn(),
}))

const revalidatePath = vi.hoisted(() => vi.fn())
vi.mock("next/cache", () => ({ revalidatePath }))

import { updateReviewAction } from "@/features/reviews/actions/update-review.action"
import { prisma } from "@/lib/db/prisma"

// Edycja własnej opinii przez updateReviewAction na prawdziwej bazie (R1, R8, R14): zapis nowej oceny i przyciętego
// tekstu z zachowaną datą utworzenia oraz odrzucenie bez zmiany w bazie. Dane własne testu, sprzątane przed i po.

const CATEGORY_SLUG = "review-edit"
const PRODUCT_SLUG_PREFIX = "review-edit-"
const EMAIL_PREFIX = "review-edit-"
const EMAIL_DOMAIN = "@desk-gear.test"
const ATTRS = { categoryType: "keyboard", layout: "TKL", switch: "Brown", color: "Czarny" }
const OLD_TEXT = "Pierwsza wersja opinii o produkcie."
const NEW_TEXT = "Poprawiona opinia po dłuższym używaniu."
const CREATED_AT = new Date("2026-01-10T09:30:00Z")

const ACTIVE_SLUG = `${PRODUCT_SLUG_PREFIX}active`
const INACTIVE_SLUG = `${PRODUCT_SLUG_PREFIX}inactive`

let categoryId: string
let activeProductId: string
const users = { author: "", stranger: "" }

async function purgeTestData() {
  // Opinie znikają kaskadą z użytkownikami i produktami.
  await prisma.user.deleteMany({ where: { email: { startsWith: EMAIL_PREFIX } } })
  await prisma.product.deleteMany({ where: { slug: { startsWith: PRODUCT_SLUG_PREFIX } } })
}

async function createProduct(slug: string, isActive: boolean) {
  return prisma.product.create({
    data: {
      slug,
      name: slug,
      description: "Opis.",
      categoryId,
      isActive,
      variants: {
        create: [{ sku: `SKU-${slug}`, attributes: ATTRS, priceGross: "99", stockQuantity: 5 }],
      },
    },
  })
}

function asCustomer(id: string) {
  session.value = { user: { id, role: "CUSTOMER" } }
}

async function reviewOf(userId: string, productId: string) {
  return prisma.review.findFirst({
    where: { userId, productId },
    select: { rating: true, text: true, createdAt: true },
  })
}

beforeAll(async () => {
  await purgeTestData()
  await prisma.category.deleteMany({ where: { slug: CATEGORY_SLUG } })
  categoryId = (
    await prisma.category.create({ data: { slug: CATEGORY_SLUG, name: "Review edit" } })
  ).id
  activeProductId = (await createProduct(ACTIVE_SLUG, true)).id
  const inactiveProductId = (await createProduct(INACTIVE_SLUG, false)).id

  for (const key of Object.keys(users) as (keyof typeof users)[]) {
    users[key] = (
      await prisma.user.create({
        data: {
          email: `${EMAIL_PREFIX}${key}${EMAIL_DOMAIN}`,
          passwordHash: "test-not-a-real-hash",
        },
      })
    ).id
  }
  // Opinie bez żadnego zamówienia: edycja nie sprawdza uprawnienia (R14).
  for (const productId of [activeProductId, inactiveProductId]) {
    await prisma.review.create({
      data: {
        userId: users.author,
        productId,
        rating: 2,
        text: OLD_TEXT,
        createdAt: CREATED_AT,
      },
    })
  }
})

beforeEach(() => {
  session.value = null
  revalidatePath.mockReset()
})

afterAll(async () => {
  await purgeTestData()
  await prisma.category.deleteMany({ where: { slug: CATEGORY_SLUG } })
  await prisma.$disconnect()
})

describe("updateReviewAction", () => {
  it("zapisuje nową ocenę i przycięty tekst, zachowuje datę utworzenia i odświeża stronę produktu (R1, R8)", async () => {
    asCustomer(users.author)

    const result = await updateReviewAction({
      productSlug: ACTIVE_SLUG,
      rating: 5,
      text: `  ${NEW_TEXT}\n `,
    })

    expect(result).toEqual({ status: "success", data: null })
    expect(revalidatePath).toHaveBeenCalledWith(`/products/${ACTIVE_SLUG}`)
    expect(await reviewOf(users.author, activeProductId)).toEqual({
      rating: 5,
      text: NEW_TEXT,
      createdAt: CREATED_AT,
    })
  })

  it("odrzuca gościa, użytkownika bez opinii i nieaktywny albo nieistniejący produkt, nie zmieniając opinii (R14)", async () => {
    const input = { rating: 1, text: NEW_TEXT }

    session.value = null
    const guest = await updateReviewAction({ productSlug: ACTIVE_SLUG, ...input })

    asCustomer(users.stranger)
    const noReview = await updateReviewAction({ productSlug: ACTIVE_SLUG, ...input })

    asCustomer(users.author)
    const inactive = await updateReviewAction({ productSlug: INACTIVE_SLUG, ...input })
    const missing = await updateReviewAction({
      productSlug: `${PRODUCT_SLUG_PREFIX}missing`,
      ...input,
    })

    expect(guest).toMatchObject({
      status: "error",
      error: { type: "auth", message: "errors.UNAUTHORIZED" },
    })
    expect(noReview).toMatchObject({
      status: "error",
      error: { type: "business", message: "errors.REVIEW_NOT_FOUND" },
    })
    for (const result of [inactive, missing]) {
      expect(result).toMatchObject({
        status: "error",
        error: { type: "business", message: "errors.REVIEW_PRODUCT_UNAVAILABLE" },
      })
    }
    expect(revalidatePath).not.toHaveBeenCalled()
    expect(await reviewOf(users.stranger, activeProductId)).toBeNull()
    const inactiveProduct = await prisma.product.findUniqueOrThrow({
      where: { slug: INACTIVE_SLUG },
    })
    expect(await reviewOf(users.author, inactiveProduct.id)).toMatchObject({
      rating: 2,
      text: OLD_TEXT,
    })
  })
})
