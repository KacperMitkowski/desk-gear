import { prisma } from "@/lib/db/prisma"

import type { StatusCount } from "./status-counts"

// Liczba zamówień każdego statusu z createdAt w przedziale [from, to] (oba końce włącznie).
export function countOrdersCreatedBetween(from: Date, to: Date): Promise<number> {
  return prisma.order.count({ where: { createdAt: { gte: from, lte: to } } })
}

// Liczba wszystkich zamówień w każdym statusie, bez okna czasu; pomija statusy bez zamówień.
export async function countOrdersByStatus(): Promise<StatusCount[]> {
  const groups = await prisma.order.groupBy({ by: ["status"], _count: { _all: true } })
  return groups.map((group) => ({ status: group.status, count: group._count._all }))
}
