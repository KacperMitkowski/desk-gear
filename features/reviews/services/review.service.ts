import * as z from "zod"

import { AppErrors } from "@/lib/errors/app-error"
import type { UserRole } from "@/lib/generated/prisma"

import { ADMIN_REVIEWS_PAGE_SIZE, REVIEWS_PAGE_SIZE } from "../constants"
import type { AdminReviewFilters } from "../admin-review-filters"
import {
  countByProduct,
  countReviewsForAdmin,
  createReview as insertReview,
  deleteOwnReview,
  findActiveProductIdBySlug,
  findByProduct,
  findOwnReview,
  findRatingsByProducts,
  findReviewsForAdmin,
  hasDeliveredOrderWithProduct,
  setReviewHiddenAt,
  updateOwnReview,
  type AdminReviewListItem,
  type OwnReviewItem,
  type ProductRating,
  type ReviewListItem,
} from "../repositories/review.repository"

const pageSchema = z.coerce.number().int().min(1).catch(1)

// Ile razy strona listy jest czytana od nowa, gdy opinie zniknęły (ukrycie, usunięcie) między liczeniem a pobraniem.
const PAGE_READ_ATTEMPTS = 3

// Strona listy przycięta do ostatniej: liczba i strona to dwa zapytania, więc ukrycie albo usunięcie opinii pomiędzy
// nimi może przesunąć ofset za koniec listy. Pusta strona dalsza niż pierwsza jest wtedy liczona i czytana od nowa,
// najwyżej PAGE_READ_ATTEMPTS razy, żeby lista nie była pusta, póki zostały jakieś opinie.
async function readClampedPage<T>(
  requested: number,
  pageSize: number,
  firstTotal: number,
  count: () => Promise<number>,
  list: (skip: number, take: number) => Promise<T[]>,
): Promise<{ items: T[]; total: number; page: number; pageCount: number }> {
  let total = firstTotal
  for (let attempt = 1; ; attempt++) {
    const pageCount = Math.max(1, Math.ceil(total / pageSize))
    const page = Math.min(requested, pageCount)
    const items = await list((page - 1) * pageSize, pageSize)
    if (items.length > 0 || page === 1 || attempt >= PAGE_READ_ATTEMPTS) {
      return { items, total, page, pageCount }
    }
    total = await count()
  }
}

// Role, które mogą pisać opinie (R1).
const REVIEWER_ROLES: UserRole[] = ["CUSTOMER", "ADMIN"]

// Zalogowany oglądający strony produktu; gość to `null`.
export type ReviewViewer = { id: string; role: UserRole } | null

// Co oglądający może zrobić w sekcji (R7, R8): gość, zalogowany bez uprawnienia, uprawniony bez opinii albo
// autor opinii (z jego opinią).
export type ReviewViewerState =
  | { status: "guest" }
  | { status: "not-eligible" }
  | { status: "eligible" }
  | { status: "has-review"; review: OwnReviewItem }

// Strona listy opinii gotowa do renderu w RSC: pozycje (bez opinii oglądającego), metadane paginacji i stan widza.
export type ReviewsSectionData = {
  items: ReviewListItem[]
  total: number
  page: number
  pageCount: number
  viewer: ReviewViewerState
  // Średnia i liczba wszystkich opinii produktu, z opinią oglądającego (R11); `null` dla produktu bez opinii (R10).
  rating: ProductRating | null
}

// Strona listy opinii admina (R2, R6): `page` to strona faktycznie zwrócona, nie żądana.
export type AdminReviewListPage = {
  items: AdminReviewListItem[]
  total: number
  page: number
  pageCount: number
}

// Uprawnienie do opinii (R1): rola klienta albo admina i własne dostarczone zamówienie z produktem.
async function isEligible(viewer: NonNullable<ReviewViewer>, productId: string): Promise<boolean> {
  return (
    REVIEWER_ROLES.includes(viewer.role) &&
    (await hasDeliveredOrderWithProduct(viewer.id, productId))
  )
}

async function getViewerState(productId: string, viewer: ReviewViewer): Promise<ReviewViewerState> {
  if (!viewer) return { status: "guest" }
  const review = await findOwnReview(viewer.id, productId)
  if (review) return { status: "has-review", review }
  return { status: (await isEligible(viewer, productId)) ? "eligible" : "not-eligible" }
}

// Dane sekcji „Opinie” strony produktu (R6, R7, R8, R11, R14): wszystkie opinie produktu od najnowszej, po 10, bez
// względu na język sklepu i język opinii; tekst wraca tak, jak zapisano. Opinia oglądającego nie wchodzi na
// listę (R8), tylko do stanu widza. `rawPage` to surowa wartość parametru `reviewsPage`: błędna wartość to strona 1,
// a strona za ostatnią zamienia się na ostatnią (nie pusta lista z napisem „Brak opinii” przy istniejących opiniach).
export async function getReviewsSectionData(
  productId: string,
  rawPage?: string,
  viewer: ReviewViewer = null,
): Promise<ReviewsSectionData> {
  const excludeUserId = viewer?.id
  const [total, viewerState, ratings] = await Promise.all([
    countByProduct(productId, excludeUserId),
    getViewerState(productId, viewer),
    findRatingsByProducts([productId]),
  ])
  const { items, page, pageCount, ...counted } = await readClampedPage(
    pageSchema.parse(rawPage),
    REVIEWS_PAGE_SIZE,
    total,
    () => countByProduct(productId, excludeUserId),
    (skip, take) => findByProduct(productId, { skip, take, excludeUserId }),
  )
  return {
    items,
    total: counted.total,
    page,
    pageCount,
    viewer: viewerState,
    rating: ratings.get(productId) ?? null,
  }
}

// Kod P2002 sprawdzany po polu `code` (jak w cart.service), bo instanceof bywa zawodny pod HMR.
function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002"
}

// Zapis opinii zalogowanego użytkownika o produkcie ze strony produktu (R2, R9, D4). Kolejno: produkt aktywny
// (R9.3), brak własnej opinii, także ukrytej (R9.2, R14 moderacji), uprawnienie (R9.1). Równoległy zapis tej samej pary, który wyprzedzi
// sprawdzenie, kończy się naruszeniem unikalności userId+productId: to ten sam błąd „opinia już jest” (R2), nie
// nieoczekiwany błąd serwera. `text` przychodzi już przycięty ze schematu (R4).
export async function createReview(
  viewer: NonNullable<ReviewViewer>,
  input: { productSlug: string; rating: number; text: string },
): Promise<void> {
  const productId = await findActiveProductIdBySlug(input.productSlug)
  if (!productId) throw AppErrors.reviewProductUnavailable()
  if (await findOwnReview(viewer.id, productId)) throw AppErrors.reviewAlreadyExists()
  if (!(await isEligible(viewer, productId))) throw AppErrors.reviewNotEligible()
  try {
    await insertReview({ userId: viewer.id, productId, rating: input.rating, text: input.text })
  } catch (error) {
    if (isUniqueViolation(error)) throw AppErrors.reviewAlreadyExists()
    throw error
  }
}

// Zmiana własnej opinii zalogowanego użytkownika (R1, R14, D9): produkt aktywny (R14.3), potem zapis; brak własnej
// opinii o produkcie (R14.2) to błąd bez zmiany czegokolwiek. Uprawnienia się nie sprawdza ponownie, bo nie wygasa
// (R14). `text` przychodzi już przycięty ze schematu (R1).
export async function updateReview(
  viewer: NonNullable<ReviewViewer>,
  input: { productSlug: string; rating: number; text: string },
): Promise<void> {
  const productId = await findActiveProductIdBySlug(input.productSlug)
  if (!productId) throw AppErrors.reviewProductUnavailable()
  const updated = await updateOwnReview(viewer.id, productId, {
    rating: input.rating,
    text: input.text,
  })
  if (!updated) throw AppErrors.reviewNotFound()
}

// Usunięcie własnej opinii zalogowanego użytkownika (R6, R14, D9): produkt aktywny (R14.3), potem usunięcie; brak
// własnej opinii o produkcie (R14.2) to błąd. Uprawnienia się nie sprawdza, bo nie wygasa (R14): po usunięciu autor
// jest znów uprawniony i może napisać nową opinię (R7).
export async function deleteReview(
  viewer: NonNullable<ReviewViewer>,
  input: { productSlug: string },
): Promise<void> {
  const productId = await findActiveProductIdBySlug(input.productSlug)
  if (!productId) throw AppErrors.reviewProductUnavailable()
  const deleted = await deleteOwnReview(viewer.id, productId)
  if (deleted) return
  // Nic nie usunięto: opinia ukryta przez moderację (R17) albo jej brak (R14.2).
  const own = await findOwnReview(viewer.id, productId)
  if (own?.hiddenAt) throw AppErrors.reviewHiddenByModeration()
  throw AppErrors.reviewNotFound()
}

// Strona listy opinii w panelu admina (R2, R3, R6): opinie wszystkich produktów wybranej widoczności (domyślnie wszystkie,
// ukryte też), od najnowszej, po 20; liczba stron i przycięcie ostatniej strony idą za przefiltrowaną liczbą.
// `filters.page` jest już zwalidowane (parseAdminReviewFilters). Strona za ostatnią zwraca ostatnią: czy żądano innej,
// wie wołający, porównując `page` z żądaną (przekierowanie na adres ostatniej strony).
export async function listReviewsForAdmin(
  filters: AdminReviewFilters,
): Promise<AdminReviewListPage> {
  const count = () => countReviewsForAdmin(filters.visibility)
  return readClampedPage(
    filters.page,
    ADMIN_REVIEWS_PAGE_SIZE,
    await count(),
    count,
    (skip, take) => findReviewsForAdmin({ skip, take, visibility: filters.visibility }),
  )
}

// Ukrycie albo przywrócenie opinii przez admina (R8, D3): ukrycie zapisuje chwilę, w której nastąpiło, przywrócenie ją
// zeruje. Rolę admina sprawdza akcja przed wywołaniem.
export async function setReviewVisibility(reviewId: string, hidden: boolean): Promise<void> {
  if (!(await setReviewHiddenAt(reviewId, hidden ? new Date() : null))) throw AppErrors.reviewGone()
}
