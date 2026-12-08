import { prisma } from "@/lib/db/prisma"

// Liczba zamówień każdego statusu z createdAt w przedziale [from, to] (oba końce włącznie).
export function countOrdersCreatedBetween(from: Date, to: Date): Promise<number> {
  return prisma.order.count({ where: { createdAt: { gte: from, lte: to } } })
}
