import { z } from "zod"

import type { OrderStatus } from "@/lib/generated/prisma"
import { ROUTES } from "@/lib/routes"
import { firstValue, type SearchParams } from "@/lib/url/search-params"

// Statusy zamówienia w kolejności enuma OrderStatus: opcje filtra statusu (R6) i jego dozwolone wartości (R17).
export const ADMIN_ORDER_STATUSES = [
  "PENDING",
  "PAID",
  "PROCESSING",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
] as const satisfies readonly OrderStatus[]

// Numer strony z adresu (R5): nie liczba całkowita >= 1 daje stronę 1, jak na liście produktów i w historii klienta.
const pageSchema = z.coerce.number().int().min(1).catch(1)

// Status spoza 6 znanych (R17) to filtr nieustawiony.
const statusSchema = z.enum(ADMIN_ORDER_STATUSES).optional().catch(undefined)

// Filtry listy zamówień admina czytane z parametrów adresu (R5, R9). Kolejne filtry (daty, szukanie) dochodzą tu.
export type AdminOrderFilters = {
  page: number
  status?: OrderStatus
}

export function parseAdminOrderFilters(raw: SearchParams): AdminOrderFilters {
  return {
    page: pageSchema.parse(firstValue(raw.page)),
    status: statusSchema.parse(firstValue(raw.status)),
  }
}

// Czy ustawiony jest jakikolwiek filtr (R11, R13); sama strona nie jest filtrem.
export function hasAdminOrderFilters(filters: Omit<AdminOrderFilters, "page">): boolean {
  return filters.status !== undefined
}

// Ścieżka listy z parametrami filtrów i stroną (R9); strona 1 i brak filtra nie trafiają do adresu.
export function buildAdminOrdersQuery(filters: Partial<AdminOrderFilters>): string {
  const params = new URLSearchParams()
  if (filters.status) params.set("status", filters.status)
  if (filters.page && filters.page > 1) params.set("page", String(filters.page))
  const qs = params.toString()
  return qs ? `${ROUTES.ADMIN_ORDERS}?${qs}` : ROUTES.ADMIN_ORDERS
}
