import { prisma } from "@/lib/db/prisma"

import { changeStatus } from "@/features/orders/services/order.service"

// #73 (P2): obsługa zdarzeń Stripe. Każde zdarzenie przetwarzane dokładnie raz:
// wiersz StripeWebhookEvent (unique stripeEventId) powstaje PRZED zmianą statusu;
// duplikat (ten sam event wysłany dwa razy) nie zmienia statusu ponownie.
// Zmiany statusu wyłącznie przez changeStatus (R3) z wpisem w historii.
export type StripeWebhookOutcome =
  | { handled: "paid" | "cancelled"; orderNumber: string }
  | { handled: "duplicate" }
  | { handled: "ignored"; reason: string }

export async function handleStripeEvent(event: {
  id: string
  type: string
  data: { object: Record<string, unknown> }
}): Promise<StripeWebhookOutcome> {
  const object = event.data.object
  const orderNumber =
    (object.metadata as { orderNumber?: string } | undefined)?.orderNumber ??
    (object.client_reference_id as string | undefined)

  // Idempotencja po stripeEventId — osobna tabela (#73). P2002 = już przetworzone.
  try {
    await prisma.stripeWebhookEvent.create({
      data: { stripeEventId: event.id, type: event.type },
    })
  } catch {
    return { handled: "duplicate" }
  }

  if (!orderNumber) return { handled: "ignored", reason: "missing orderNumber metadata" }

  const order = await prisma.order.findUnique({
    where: { orderNumber },
    select: { id: true, status: true },
  })
  if (!order) return { handled: "ignored", reason: "order not found" }

  switch (event.type) {
    case "checkout.session.completed": {
      if (order.status === "PAID") return { handled: "duplicate" }
      // PENDING -> PAID; changeStatus zwraca stan na magazyn tylko przy CANCELLED.
      await changeStatus(order.id, "PAID", { reason: `stripe:${event.id}` })
      return { handled: "paid", orderNumber }
    }
    case "checkout.session.expired":
    case "payment_intent.payment_failed": {
      if (order.status === "CANCELLED") return { handled: "duplicate" }
      // PENDING -> CANCELLED; changeStatus zwraca ilości pozycji na stan (R10).
      await changeStatus(order.id, "CANCELLED", { reason: `stripe:${event.id}` })
      return { handled: "cancelled", orderNumber }
    }
    default:
      return { handled: "ignored", reason: `unhandled event type ${event.type}` }
  }
}
