import { startOfWarsawDay, startOfWarsawWeek } from "@/lib/date/warsaw-day-week-start"

import { countOrdersCreatedBetween } from "./dashboard.queries"

export type DashboardData = {
  ordersToday: number
  ordersThisWeek: number
}

// Dane dashboardu panelu (R2, R3): zamówienia w każdym statusie od początku dnia / tygodnia Europe/Warsaw
// do `now`. Bez cache (R14): każde wywołanie czyta bazę. `now` pozwala testom podać stałą chwilę.
export async function getDashboardData(now: Date = new Date()): Promise<DashboardData> {
  const [ordersToday, ordersThisWeek] = await Promise.all([
    countOrdersCreatedBetween(startOfWarsawDay(now), now),
    countOrdersCreatedBetween(startOfWarsawWeek(now), now),
  ])
  return { ordersToday, ordersThisWeek }
}
