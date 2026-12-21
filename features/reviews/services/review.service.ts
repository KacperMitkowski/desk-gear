import * as z from "zod"

import { REVIEWS_PAGE_SIZE } from "../constants"
import {
  countByProduct,
  findByProduct,
  type ReviewListItem,
} from "../repositories/review.repository"

const pageSchema = z.coerce.number().int().min(1).catch(1)

// Strona listy opinii gotowa do renderu w RSC: pozycje i metadane paginacji.
export type ReviewsSectionData = {
  items: ReviewListItem[]
  total: number
  page: number
  pageCount: number
}

// Dane sekcji „Opinie” strony produktu (R6, R11, R14): wszystkie opinie produktu od najnowszej, po 10, bez
// względu na język sklepu i język opinii; tekst wraca tak, jak zapisano. `rawPage` to surowa wartość parametru
// `reviewsPage`: błędna wartość to strona 1, a strona za ostatnią zamienia się na ostatnią (nie pusta lista
// z napisem „Brak opinii” przy istniejących opiniach).
export async function getReviewsSectionData(
  productId: string,
  rawPage?: string,
): Promise<ReviewsSectionData> {
  const total = await countByProduct(productId)
  const pageCount = Math.max(1, Math.ceil(total / REVIEWS_PAGE_SIZE))
  const page = Math.min(pageSchema.parse(rawPage), pageCount)
  const items = await findByProduct(productId, {
    skip: (page - 1) * REVIEWS_PAGE_SIZE,
    take: REVIEWS_PAGE_SIZE,
  })
  return { items, total, page, pageCount }
}
