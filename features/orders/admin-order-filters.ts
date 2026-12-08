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

// Data kalendarzowa YYYY-MM-DD (R17): wzorzec nie wystarcza (2026-02-30), więc data musi przetrwać obieg przez Date.UTC.
function isCalendarDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return false
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])]
  const date = new Date(Date.UTC(year, month - 1, day))
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  )
}

// Dzień „Od” lub „Do” z adresu (R7, R17): tekst, który nie jest poprawną datą, to filtr nieustawiony.
const daySchema = z.string().refine(isCalendarDate).optional().catch(undefined)

// Tekst szukania z adresu (R8): przycięty, a pusty to brak szukania.
const searchSchema = z
  .string()
  .transform((value) => value.trim() || undefined)
  .optional()
  .catch(undefined)

// Filtry listy zamówień admina czytane z parametrów adresu (R5, R9). `from`/`to` to dni YYYY-MM-DD w Europe/Warsaw;
// „Od” późniejsze niż „Do” zostaje, jak podano (R18, D7). `q` to przycięty tekst szukania po numerze lub e-mailu (R8).
export type AdminOrderFilters = {
  page: number
  status?: OrderStatus
  from?: string
  to?: string
  q?: string
}

export function parseAdminOrderFilters(raw: SearchParams): AdminOrderFilters {
  return {
    page: pageSchema.parse(firstValue(raw.page)),
    status: statusSchema.parse(firstValue(raw.status)),
    from: daySchema.parse(firstValue(raw.from)),
    to: daySchema.parse(firstValue(raw.to)),
    q: searchSchema.parse(firstValue(raw.q)),
  }
}

// Czy ustawiony jest jakikolwiek filtr (R11, R13); sama strona nie jest filtrem.
export function hasAdminOrderFilters(filters: Omit<AdminOrderFilters, "page">): boolean {
  return (
    filters.status !== undefined ||
    filters.from !== undefined ||
    filters.to !== undefined ||
    filters.q !== undefined
  )
}

// Ścieżka listy z parametrami filtrów i stroną (R9); strona 1 i brak filtra nie trafiają do adresu.
export function buildAdminOrdersQuery(filters: Partial<AdminOrderFilters>): string {
  const params = new URLSearchParams()
  if (filters.status) params.set("status", filters.status)
  if (filters.from) params.set("from", filters.from)
  if (filters.to) params.set("to", filters.to)
  if (filters.q) params.set("q", filters.q)
  if (filters.page && filters.page > 1) params.set("page", String(filters.page))
  const qs = params.toString()
  return qs ? `${ROUTES.ADMIN_ORDERS}?${qs}` : ROUTES.ADMIN_ORDERS
}
