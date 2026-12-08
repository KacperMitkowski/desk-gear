import { prisma } from "@/lib/db/prisma"

import { LOW_STOCK_LIST_LIMIT, LOW_STOCK_THRESHOLD } from "./constants"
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

export type LowStockVariantRow = {
  id: string
  productName: string
  attributes: Record<string, unknown>
  stock: number
}

const LOW_STOCK_WHERE = {
  stockQuantity: { lte: LOW_STOCK_THRESHOLD },
  product: { isActive: true },
}

// Liczba wszystkich wariantów aktywnych produktów o stanie <= LOW_STOCK_THRESHOLD (R8).
export function countLowStockVariants(): Promise<number> {
  return prisma.productVariant.count({ where: LOW_STOCK_WHERE })
}

// Najwyżej LOW_STOCK_LIST_LIMIT takich wariantów: rosnąco po stanie, potem po nazwie produktu (R9).
// `id` na końcu daje stały porządek przy równym stanie i równej nazwie.
export async function findLowStockVariants(): Promise<LowStockVariantRow[]> {
  const rows = await prisma.productVariant.findMany({
    where: LOW_STOCK_WHERE,
    orderBy: [{ stockQuantity: "asc" }, { product: { name: "asc" } }, { id: "asc" }],
    take: LOW_STOCK_LIST_LIMIT,
    select: {
      id: true,
      stockQuantity: true,
      attributes: true,
      product: { select: { name: true } },
    },
  })
  return rows.map((row) => ({
    id: row.id,
    productName: row.product.name,
    attributes: row.attributes as Record<string, unknown>,
    stock: row.stockQuantity,
  }))
}
