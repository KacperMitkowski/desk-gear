import { notFound } from "next/navigation"

import { prisma } from "@/lib/db/prisma"
import type { OrderStatus } from "@/lib/generated/prisma"
import { AppErrors } from "@/lib/errors/app-error"

import {
  createStatusChange,
  findOrderStatus,
  returnItemsToStock,
  updateOrderStatus,
  type OrderTx,
} from "../repositories/order.repository"
import { isTransitionAllowed } from "../transitions"
import type { ChangeStatusOptions, ChangeStatusOutcome } from "../types"

// Jedyna droga zmiany statusu zamówienia (R3). Bez roli: sprawdzają ją akcje (R6, D3).
// Przejście spoza tabeli R1 -> ORDER_INVALID_STATUS_TRANSITION (D4); brak zamówienia -> notFound() (D6).
// Z `tx` działa w transakcji wołającego (R4), bez niej otwiera własną; zmiana i wiersz historii (R5)
// zapisują się razem albo wcale. Anulowanie zwraca też ilości pozycji na stan (R10, D7), w tej samej transakcji.
export async function changeStatus(
  orderId: string,
  toStatus: OrderStatus,
  options: ChangeStatusOptions = {},
): Promise<ChangeStatusOutcome> {
  const { changedById = null, reason = null, tx } = options
  if (tx) return applyStatusChange(tx, orderId, toStatus, changedById, reason)
  return prisma.$transaction((ownTx) =>
    applyStatusChange(ownTx, orderId, toStatus, changedById, reason),
  )
}

async function applyStatusChange(
  tx: OrderTx,
  orderId: string,
  toStatus: OrderStatus,
  changedById: string | null,
  reason: string | null,
): Promise<ChangeStatusOutcome> {
  const fromStatus = await findOrderStatus(tx, orderId)
  if (!fromStatus) notFound()
  if (
    !isTransitionAllowed(fromStatus, toStatus) ||
    !(await updateOrderStatus(tx, orderId, fromStatus, toStatus))
  ) {
    throw AppErrors.orderInvalidStatusTransition(fromStatus, toStatus)
  }
  await createStatusChange(tx, { orderId, fromStatus, toStatus, changedById, reason })
  if (toStatus === "CANCELLED") await returnItemsToStock(tx, orderId)
  return { status: toStatus }
}
