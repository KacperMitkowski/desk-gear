"use server"

import { createCheckoutSession } from "@/features/orders/services/checkout-session.service"
import { getOrderForViewer } from "@/features/orders/services/order.service"
import type { OrderViewer } from "@/features/orders/types"
import type { ActionResult } from "@/lib/actions/action-result"
import { toActionResult } from "@/lib/actions/to-action-result"
import { auth } from "@/lib/auth/auth"
import { AppErrors } from "@/lib/errors/app-error"
import { readOrderCookie } from "@/lib/orders/order-cookie"

// Kto pyta: te same zasady dostępu co strona płatności i podziękowania (R8), zalogowany po sesji, gość po podpisanym cookie.
async function getViewer(): Promise<OrderViewer> {
  const session = await auth()
  const userId = session?.user?.id
  if (userId) return { kind: "user", userId }
  return { kind: "guest", cookieOrderNumber: await readOrderCookie() }
}

// Ponowna płatność zamówienia PENDING (R9, D3): nowa sesja Stripe Checkout jak przy składaniu zamówienia (R3),
// jej id nadpisuje `stripeCheckoutSessionId`, akcja zwraca URL Stripe bez redirectu. Zamówienie, którego widz nie
// może zobaczyć, kończy się `notFound()` z `getOrderForViewer` (bez sesji); dostęp jest sprawdzany poza
// `toActionResult`, który inaczej zamieniłby ten 404 na błąd serwera. Zamówienie w innym statusie niż PENDING
// kończy się błędem biznesowym, także bez sesji. Porażka Stripe rzuca (błąd serwera z traceId), zamówienie bez zmian.
export async function retryPaymentAction(orderNumber: string): Promise<ActionResult<string>> {
  const order = await getOrderForViewer(orderNumber, await getViewer())
  return toActionResult(async () => {
    if (order.status !== "PENDING") {
      throw AppErrors.orderInvalidStatusTransition(order.status, "PENDING")
    }
    return createCheckoutSession(order.orderNumber)
  })
}
