"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"

import { changeStatus } from "@/features/orders/services/order.service"
import type { ActionResult } from "@/lib/actions/action-result"
import { toActionResult } from "@/lib/actions/to-action-result"
import { requireRole } from "@/lib/auth/require-role"
import { OrderStatus } from "@/lib/generated/prisma"
import { ROUTES } from "@/lib/routes"

const changeOrderStatusSchema = z.object({
  orderId: z.uuid(),
  toStatus: z.enum(OrderStatus),
})

// Strona szczegółów /admin/orders/[number]: akcja zna id zamówienia, nie numer, więc odświeża wzorzec trasy.
const ADMIN_ORDER_PAGE_PATTERN = `${ROUTES.ADMIN_ORDERS}/[number]`

// Zmiana statusu zamówienia przez administratora (R17-R20): rola ADMIN przed wszystkim (R19), potem jedyna
// droga zmiany statusu z autorem w historii (R17); anulowanie zwraca stan magazynu w tej samej transakcji (R18).
// Przejście niedozwolone -> błąd biznesowy, nieznane id -> błąd nieoczekiwany (R20). Odświeża listę i szczegóły.
export async function changeOrderStatusAction(input: {
  orderId: string
  toStatus: OrderStatus
}): Promise<ActionResult<{ status: OrderStatus }>> {
  return toActionResult(async () => {
    const session = await requireRole(["ADMIN"])
    const { orderId, toStatus } = changeOrderStatusSchema.parse(input)

    const outcome = await changeStatus(orderId, toStatus, { changedById: session.user.id })

    revalidatePath(ROUTES.ADMIN_ORDERS)
    revalidatePath(ADMIN_ORDER_PAGE_PATTERN, "page")
    return outcome
  })
}
