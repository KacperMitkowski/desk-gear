import { z } from "zod"

import { ROUTES } from "@/lib/routes"
import { firstValue, type SearchParams } from "@/lib/url/search-params"

// Numer strony z adresu (R2): nie liczba całkowita >= 1 daje stronę 1, jak na listach zamówień i produktów.
const pageSchema = z.coerce.number().int().min(1).catch(1)

// Parametry listy opinii w panelu: na razie tylko strona (szukanie i filtry są poza zakresem).
export type AdminReviewFilters = { page: number }

export function parseAdminReviewFilters(raw: SearchParams): AdminReviewFilters {
  return { page: pageSchema.parse(firstValue(raw.page)) }
}

// Adres listy z numerem strony (R6); strona 1 nie trafia do adresu.
export function buildAdminReviewsQuery({ page }: Partial<AdminReviewFilters>): string {
  return page && page > 1 ? `${ROUTES.ADMIN_REVIEWS}?page=${page}` : ROUTES.ADMIN_REVIEWS
}
