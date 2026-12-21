import { formatVariantAttributes } from "@/features/cart/format-variant-attributes"
import { createLocaleTranslator } from "@/i18n/translator"
import { startOfWarsawDay, startOfWarsawWeek } from "@/lib/date/warsaw-day-week-start"

import type { LowStockEntry } from "./components/dashboard-low-stock"
import {
  countLowStockVariants,
  countOrdersByStatus,
  countOrdersCreatedBetween,
  findLowStockVariants,
} from "./dashboard.queries"
import { toStatusCounts, type StatusCount } from "./status-counts"

// Etykiety atrybutów w panelu zawsze po polsku (D2), bez względu na język żądania.
const t = createLocaleTranslator("pl")

export type DashboardData = {
  ordersToday: number
  ordersThisWeek: number
  statusCounts: StatusCount[]
  lowStockCount: number
  lowStockVariants: LowStockEntry[]
}

// Dane dashboardu panelu (R2, R3, R5, R8-R10): zamówienia w każdym statusie od początku dnia / tygodnia Europe/Warsaw
// do `now`, liczba wszystkich zamówień per status (bez okna czasu) oraz warianty o niskim stanie aktywnych produktów
// (liczba i lista, atrybuty tekstem jak w koszyku). Bez cache (R14): każde wywołanie czyta bazę.
// `now` pozwala testom podać stałą chwilę.
export async function getDashboardData(now: Date = new Date()): Promise<DashboardData> {
  const [ordersToday, ordersThisWeek, statusGroups, lowStockCount, lowStockRows] =
    await Promise.all([
      countOrdersCreatedBetween(startOfWarsawDay(now), now),
      countOrdersCreatedBetween(startOfWarsawWeek(now), now),
      countOrdersByStatus(),
      countLowStockVariants(),
      findLowStockVariants(),
    ])
  return {
    ordersToday,
    ordersThisWeek,
    statusCounts: toStatusCounts(statusGroups),
    lowStockCount,
    lowStockVariants: lowStockRows.map((row) => ({
      id: row.id,
      productName: row.productName,
      attributes: formatVariantAttributes(row.attributes, t),
      stock: row.stock,
    })),
  }
}
