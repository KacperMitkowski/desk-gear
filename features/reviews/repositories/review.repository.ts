import { prisma } from "@/lib/db/prisma"

import type { AdminReviewVisibility } from "../admin-review-filters"

// Opinia na liście strony produktu (R13): ocena, tekst i data; bez żadnych danych autora.
export type ReviewListItem = {
  id: string
  rating: number
  text: string
  createdAt: Date
}

// Własna opinia oglądającego (R13): jak pozycja listy, plus moment ukrycia przez moderację (`null` = widoczna).
export type OwnReviewItem = ReviewListItem & { hiddenAt: Date | null }

// Pola opinii widoczne na stronie: autor (`userId`, e-mail) nie opuszcza bazy (R13).
const LIST_SELECT = { id: true, rating: true, text: true, createdAt: true } as const

// Widoczne opinie produktu od najnowszej (ukryte nie wchodzą, R12.1), `skip`/`take` wycinają stronę; `id` (UUID v7,
// rosnący w czasie) rozstrzyga remisy `createdAt`. `excludeUserId` pomija opinię oglądającego: widzi ją w bloku
// „Twoja opinia” (R8).
export async function findByProduct(
  productId: string,
  { skip, take, excludeUserId }: { skip: number; take: number; excludeUserId?: string },
): Promise<ReviewListItem[]> {
  return prisma.review.findMany({
    where: {
      productId,
      hiddenAt: null,
      ...(excludeUserId ? { userId: { not: excludeUserId } } : {}),
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip,
    take,
    select: LIST_SELECT,
  })
}

// Liczba widocznych opinii produktu (bez opinii `excludeUserId`, jak lista): podstawa liczby stron.
export async function countByProduct(productId: string, excludeUserId?: string): Promise<number> {
  return prisma.review.count({
    where: {
      productId,
      hiddenAt: null,
      ...(excludeUserId ? { userId: { not: excludeUserId } } : {}),
    },
  })
}

// Średnia ocena i liczba opinii produktu (R9, R11): wszystkie widoczne opinie, także oglądającego (R12.2).
export type ProductRating = { average: number; count: number }

// Średnia i liczba widocznych opinii podanych produktów jednym zapytaniem grupującym (D7, R12.3). Produkt bez
// widocznych opinii nie ma wpisu w wyniku (R10). Średnia wraca niezaokrąglona: zaokrągla dopiero wyświetlenie.
export async function findRatingsByProducts(
  productIds: string[],
): Promise<Map<string, ProductRating>> {
  const groups = await prisma.review.groupBy({
    by: ["productId"],
    where: { productId: { in: productIds }, hiddenAt: null },
    _avg: { rating: true },
    _count: { _all: true },
  })
  return new Map(
    groups.map((group) => [
      group.productId,
      { average: group._avg.rating ?? 0, count: group._count._all },
    ]),
  )
}

// Własna opinia użytkownika o produkcie (R8); jedna na parę użytkownik-produkt. Wraca także ukryta (D2), z `hiddenAt`.
export async function findOwnReview(
  userId: string,
  productId: string,
): Promise<OwnReviewItem | null> {
  return prisma.review.findFirst({
    where: { userId, productId },
    select: { ...LIST_SELECT, hiddenAt: true },
  })
}

// Uprawnienie do opinii (R1, D1): własne zamówienie użytkownika (`userId`, nie ten sam e-mail z zamówienia
// gościa) w statusie DELIVERED z dowolnym wariantem produktu.
export async function hasDeliveredOrderWithProduct(
  userId: string,
  productId: string,
): Promise<boolean> {
  const count = await prisma.order.count({
    where: {
      userId,
      status: "DELIVERED",
      items: { some: { variant: { productId } } },
    },
  })
  return count > 0
}

// Id aktywnego produktu o tym slugu (R9.3); produkt nieaktywny albo nieistniejący to `null`.
export async function findActiveProductIdBySlug(slug: string): Promise<string | null> {
  const product = await prisma.product.findFirst({
    where: { slug, isActive: true },
    select: { id: true },
  })
  return product?.id ?? null
}

// Zapis opinii (R2-R4). Druga opinia tej samej pary użytkownik-produkt kończy się błędem unikalności Prismy (P2002).
export async function createReview(data: {
  userId: string
  productId: string
  rating: number
  text: string
}): Promise<void> {
  await prisma.review.create({ data, select: { id: true } })
}

// Zmiana oceny i tekstu własnej opinii (R1, R3, R4); `createdAt` zostaje, bo kolumna nie jest w `data` (R8, D3).
// `false`, gdy użytkownik nie ma opinii o tym produkcie (R14.2): `updateMany` zamiast `update`, żeby brak
// wiersza nie był wyjątkiem Prismy, a jedno zapytanie pokrywało też opinię usuniętą w międzyczasie.
export async function updateOwnReview(
  userId: string,
  productId: string,
  data: { rating: number; text: string },
): Promise<boolean> {
  const { count } = await prisma.review.updateMany({ where: { userId, productId }, data })
  return count > 0
}

// Usunięcie własnej, widocznej opinii (R6, R14.2, R17): `false`, gdy użytkownik nie ma opinii o tym produkcie albo
// jest ona ukryta przez moderację (`hiddenAt` w warunku, więc ukrycie w międzyczasie też jej nie usuwa). `deleteMany`
// z tego samego powodu co `updateOwnReview`: brak wiersza nie jest wyjątkiem Prismy.
export async function deleteOwnReview(userId: string, productId: string): Promise<boolean> {
  const { count } = await prisma.review.deleteMany({ where: { userId, productId, hiddenAt: null } })
  return count > 0
}

// Opinia na liście admina (R4): produkt, ocena, tekst, e-mail autora (tylko dla admina), data i moment ukrycia.
export type AdminReviewListItem = {
  id: string
  productName: string
  productSlug: string
  rating: number
  text: string
  authorEmail: string
  createdAt: Date
  hiddenAt: Date | null
}

// Warunek filtra widoczności (R3): `hiddenAt` puste to widoczna, wypełnione to ukryta; „wszystkie” i każda nieznana
// wartość nie zawężają zapytania.
function visibilityWhere(visibility: AdminReviewVisibility) {
  if (visibility === "visible") return { hiddenAt: null }
  if (visibility === "hidden") return { hiddenAt: { not: null } }
  return {}
}

// Strona opinii wszystkich produktów dla admina (R2, R4): ukryte też (chyba że zawęża je filtr), od najnowszej; `id` (UUID v7) rozstrzyga remisy
// `createdAt`. E-mail autora wychodzi z bazy tylko tym zapytaniem, wołanym wyłącznie z panelu.
export async function findReviewsForAdmin({
  skip,
  take,
  visibility,
}: {
  skip: number
  take: number
  visibility: AdminReviewVisibility
}): Promise<AdminReviewListItem[]> {
  const rows = await prisma.review.findMany({
    where: visibilityWhere(visibility),
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip,
    take,
    select: {
      id: true,
      rating: true,
      text: true,
      createdAt: true,
      hiddenAt: true,
      product: { select: { name: true, slug: true } },
      user: { select: { email: true } },
    },
  })
  return rows.map(({ product, user, ...review }) => ({
    ...review,
    productName: product.name,
    productSlug: product.slug,
    authorEmail: user.email,
  }))
}

// Liczba opinii wybranej widoczności (ukrytych też przy „wszystkich”): podstawa liczby stron listy admina.
export async function countReviewsForAdmin(visibility: AdminReviewVisibility): Promise<number> {
  return prisma.review.count({ where: visibilityWhere(visibility) })
}

// Ukrycie albo przywrócenie opinii przez moderację (R8, D3): `hiddenAt` to moment ukrycia, `null` to widoczna.
// Zwraca, czy opinia istniała: `false` dla nieznanego id (np. autor usunął ją przy otwartym panelu).
export async function setReviewHiddenAt(reviewId: string, hiddenAt: Date | null): Promise<boolean> {
  const { count } = await prisma.review.updateMany({ where: { id: reviewId }, data: { hiddenAt } })
  return count > 0
}
