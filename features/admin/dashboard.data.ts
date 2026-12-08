import { startOfWarsawDay, startOfWarsawWeek } from "@/lib/date/warsaw-day-week-start"

import { countOrdersByStatus, countOrdersCreatedBetween } from "./dashboard.queries"
import { toStatusCounts, type StatusCount } from "./status-counts"

export type DashboardData = {
  ordersToday: number
  ordersThisWeek: number
  statusCounts: StatusCount[]
}

// Dane dashboardu panelu (R2, R3, R5): zamówienia w każdym statusie od początku dnia / tygodnia Europe/Warsaw
// do `now` oraz liczba wszystkich zamówień per status (bez okna czasu). Bez cache (R14): każde wywołanie czyta bazę.
// `now` pozwala testom podać stałą chwilę.
export async function getDashboardData(now: Date = new Date()): Promise<DashboardData> {
  const [ordersToday, ordersThisWeek, statusGroups] = await Promise.all([
    countOrdersCreatedBetween(startOfWarsawDay(now), now),
    countOrdersCreatedBetween(startOfWarsawWeek(now), now),
    countOrdersByStatus(),
  ])
  return { ordersToday, ordersThisWeek, statusCounts: toStatusCounts(statusGroups) }
}
