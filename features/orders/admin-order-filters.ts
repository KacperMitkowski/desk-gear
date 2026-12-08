import { z } from "zod"

import { firstValue, type SearchParams } from "@/lib/url/search-params"

// Numer strony z adresu (R5): nie liczba całkowita >= 1 daje stronę 1, jak na liście produktów i w historii klienta.
const pageSchema = z.coerce.number().int().min(1).catch(1)

// Filtry listy zamówień admina czytane z parametrów adresu (R5). Kolejne filtry (status, daty, szukanie) dochodzą tu.
export type AdminOrderFilters = {
  page: number
}

export function parseAdminOrderFilters(raw: SearchParams): AdminOrderFilters {
  return { page: pageSchema.parse(firstValue(raw.page)) }
}
