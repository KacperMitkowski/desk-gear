import { z } from "zod"

import { ROUTES } from "@/lib/routes"
import { firstValue, type SearchParams } from "@/lib/url/search-params"

// Wybory filtra widoczności listy opinii (R3), w kolejności przycisków; „wszystkie” to brak filtra.
export const ADMIN_REVIEW_VISIBILITIES = ["all", "visible", "hidden"] as const
export type AdminReviewVisibility = (typeof ADMIN_REVIEW_VISIBILITIES)[number]

// Numer strony z adresu (R2): nie liczba całkowita >= 1 daje stronę 1, jak na listach zamówień i produktów.
const pageSchema = z.coerce.number().int().min(1).catch(1)

// Wartość spoza trzech znanych to „wszystkie” (R3), jak status zamówienia spoza listy to filtr nieustawiony.
const visibilitySchema = z.enum(ADMIN_REVIEW_VISIBILITIES).catch("all")

// Parametry listy opinii w panelu: strona i widoczność (szukanie jest poza zakresem).
export type AdminReviewFilters = { page: number; visibility: AdminReviewVisibility }

export function parseAdminReviewFilters(raw: SearchParams): AdminReviewFilters {
  return {
    page: pageSchema.parse(firstValue(raw.page)),
    visibility: visibilitySchema.parse(firstValue(raw.visibility)),
  }
}

// Adres listy ze stroną i widocznością (R3, R6); strona 1 i „wszystkie” nie trafiają do adresu.
export function buildAdminReviewsQuery({ page, visibility }: Partial<AdminReviewFilters>): string {
  const params = new URLSearchParams()
  if (visibility && visibility !== "all") params.set("visibility", visibility)
  if (page && page > 1) params.set("page", String(page))
  const query = params.toString()
  return query ? `${ROUTES.ADMIN_REVIEWS}?${query}` : ROUTES.ADMIN_REVIEWS
}
