import * as z from "zod"

import type { UserRole } from "@/lib/generated/prisma"

import { REVIEWS_PAGE_SIZE } from "../constants"
import {
  countByProduct,
  findByProduct,
  findOwnReview,
  hasDeliveredOrderWithProduct,
  type ReviewListItem,
} from "../repositories/review.repository"

const pageSchema = z.coerce.number().int().min(1).catch(1)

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
  | { status: "has-review"; review: ReviewListItem }

// Strona listy opinii gotowa do renderu w RSC: pozycje (bez opinii oglądającego), metadane paginacji i stan widza.
export type ReviewsSectionData = {
  items: ReviewListItem[]
  total: number
  page: number
  pageCount: number
  viewer: ReviewViewerState
}

async function getViewerState(productId: string, viewer: ReviewViewer): Promise<ReviewViewerState> {
  if (!viewer) return { status: "guest" }
  const review = await findOwnReview(viewer.id, productId)
  if (review) return { status: "has-review", review }
  const eligible =
    REVIEWER_ROLES.includes(viewer.role) &&
    (await hasDeliveredOrderWithProduct(viewer.id, productId))
  return { status: eligible ? "eligible" : "not-eligible" }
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
  const [total, viewerState] = await Promise.all([
    countByProduct(productId, excludeUserId),
    getViewerState(productId, viewer),
  ])
  const pageCount = Math.max(1, Math.ceil(total / REVIEWS_PAGE_SIZE))
  const page = Math.min(pageSchema.parse(rawPage), pageCount)
  const items = await findByProduct(productId, {
    skip: (page - 1) * REVIEWS_PAGE_SIZE,
    take: REVIEWS_PAGE_SIZE,
    excludeUserId,
  })
  return { items, total, page, pageCount, viewer: viewerState }
}
