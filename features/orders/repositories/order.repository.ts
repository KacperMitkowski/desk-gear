import type { OrderStatus, Prisma } from "@/lib/generated/prisma"

export type OrderTx = Prisma.TransactionClient

// Bieżący status zamówienia; brak zamówienia -> null.
export async function findOrderStatus(tx: OrderTx, orderId: string): Promise<OrderStatus | null> {
  const order = await tx.order.findUnique({ where: { id: orderId }, select: { status: true } })
  return order?.status ?? null
}

// Jedyne miejsce zapisu statusu zamówienia (R3). Warunek na poprzedni status sprawia, że równoległa
// zmiana nie nadpisze cudzej po cichu: false, gdy zamówienie nie ma już statusu `from`.
export async function updateOrderStatus(
  tx: OrderTx,
  orderId: string,
  from: OrderStatus,
  to: OrderStatus,
): Promise<boolean> {
  const { count } = await tx.order.updateMany({
    where: { id: orderId, status: from },
    data: { status: to },
  })
  return count > 0
}

export async function createStatusChange(
  tx: OrderTx,
  data: {
    orderId: string
    fromStatus: OrderStatus
    toStatus: OrderStatus
    changedById: string | null
    reason: string | null
  },
): Promise<void> {
  await tx.orderStatusChange.create({ data })
}

// Zwraca na stan ilości ze wszystkich pozycji zamówienia (R10); pozycje tego samego wariantu sumują się.
// `increment` liczy po stronie bazy, więc równoległa zmiana stocku nie ginie.
export async function returnItemsToStock(tx: OrderTx, orderId: string): Promise<void> {
  const totals = await tx.orderItem.groupBy({
    by: ["variantId"],
    where: { orderId },
    _sum: { quantity: true },
  })
  for (const { variantId, _sum } of totals) {
    await tx.productVariant.update({
      where: { id: variantId },
      data: { stockQuantity: { increment: _sum.quantity ?? 0 } },
    })
  }
}
