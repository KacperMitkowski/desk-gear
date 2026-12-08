import type { OrderStatus } from "@/lib/generated/prisma"

export type StatusCount = { status: OrderStatus; count: number }

// Kolejność statusów enuma OrderStatus (R5).
export const ORDER_STATUSES: readonly OrderStatus[] = [
  "PENDING",
  "PAID",
  "PROCESSING",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
]

// Zamienia pogrupowane liczby w dokładnie jeden wpis na status, w kolejności enuma; brakujący status ma 0 (R5, R6).
export function toStatusCounts(groups: readonly StatusCount[]): StatusCount[] {
  return ORDER_STATUSES.map((status) => ({
    status,
    count: groups.find((group) => group.status === status)?.count ?? 0,
  }))
}
