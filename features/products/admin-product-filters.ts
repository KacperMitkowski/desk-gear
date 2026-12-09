import { z } from "zod"

import { ROUTES } from "@/lib/routes"
import { firstValue, type SearchParams } from "@/lib/url/search-params"

// Status produktu na liście admina (R5): wszystkie, aktywne albo wyłączone.
export const ADMIN_PRODUCT_STATUSES = ["all", "active", "deactivated"] as const

// Sortowanie listy (R4, D3): kolumna (nazwa, data utworzenia, łączny stan magazynu) i kierunek w jednej wartości.
export const ADMIN_PRODUCT_SORTS = [
  "name-asc",
  "name-desc",
  "created-asc",
  "created-desc",
  "stock-asc",
  "stock-desc",
] as const

export type AdminProductStatus = (typeof ADMIN_PRODUCT_STATUSES)[number]
export type AdminProductSort = (typeof ADMIN_PRODUCT_SORTS)[number]

// Bez wybranego sortowania lista pokazuje najnowsze produkty najpierw (R4).
export const DEFAULT_ADMIN_PRODUCT_SORT: AdminProductSort = "created-desc"
export const DEFAULT_ADMIN_PRODUCT_STATUS: AdminProductStatus = "all"

// Numer strony z adresu (R6): nie liczba całkowita >= 1 daje stronę 1, jak na liście zamówień.
const pageSchema = z.coerce.number().int().min(1).catch(1)

// Status spoza 3 znanych (R6) to „wszystkie”.
const statusSchema = z.enum(ADMIN_PRODUCT_STATUSES).catch(DEFAULT_ADMIN_PRODUCT_STATUS)

// Sortowanie spoza 6 znanych (R6) to domyślne, data utworzenia malejąco.
const sortSchema = z.enum(ADMIN_PRODUCT_SORTS).catch(DEFAULT_ADMIN_PRODUCT_SORT)

// Kategoria to uuid (kolumna `@db.Uuid`): tekst, który nim nie jest, to filtr nieustawiony (R6), a nie błąd bazy.
const categorySchema = z.uuid().optional().catch(undefined)

// Tekst szukania z adresu (R3, R6): przycięty, a pusty to brak szukania.
const searchSchema = z
  .string()
  .transform((value) => value.trim() || undefined)
  .optional()
  .catch(undefined)

// Szukanie, filtry, sortowanie i strona listy produktów admina czytane z adresu (R6).
export type AdminProductFilters = {
  q?: string
  category?: string
  status: AdminProductStatus
  sort: AdminProductSort
  page: number
}

export function parseAdminProductFilters(raw: SearchParams): AdminProductFilters {
  return {
    q: searchSchema.parse(firstValue(raw.q)),
    category: categorySchema.parse(firstValue(raw.category)),
    status: statusSchema.parse(firstValue(raw.status)),
    sort: sortSchema.parse(firstValue(raw.sort)),
    page: pageSchema.parse(firstValue(raw.page)),
  }
}

// Czy ustawiony jest szukanie, kategoria lub status (R10); strona i sortowanie nie są filtrami.
export function hasAdminProductFilters(filters: Partial<AdminProductFilters>): boolean {
  return (
    filters.q !== undefined ||
    filters.category !== undefined ||
    (filters.status !== undefined && filters.status !== DEFAULT_ADMIN_PRODUCT_STATUS)
  )
}

// Ścieżka listy z parametrami (R6); brak wartości, status „wszystkie”, domyślne sortowanie i strona 1 nie trafiają do adresu.
export function buildAdminProductsQuery(filters: Partial<AdminProductFilters>): string {
  const params = new URLSearchParams()
  if (filters.q) params.set("q", filters.q)
  if (filters.category) params.set("category", filters.category)
  if (filters.status && filters.status !== DEFAULT_ADMIN_PRODUCT_STATUS) {
    params.set("status", filters.status)
  }
  if (filters.sort && filters.sort !== DEFAULT_ADMIN_PRODUCT_SORT) params.set("sort", filters.sort)
  if (filters.page && filters.page > 1) params.set("page", String(filters.page))
  const qs = params.toString()
  return qs ? `${ROUTES.ADMIN_PRODUCTS}?${qs}` : ROUTES.ADMIN_PRODUCTS
}
