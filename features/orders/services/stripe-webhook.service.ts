import Stripe from "stripe"

import { env } from "@/env"
import { prisma } from "@/lib/db/prisma"
import { AppError } from "@/lib/errors/app-error"

import { createProcessedStripeEvent, findOrderNumberById } from "../repositories/order.repository"
import { changeStatus } from "./order.service"

// Powód zmiany zapisywany w historii statusów (R12.1, D6); autora brak, więc panel pokazuje "System".
const PAID_REASON = "Stripe: płatność potwierdzona"

// Wynik obsługi zdarzenia: `paid` niesie numer zamówienia, które właśnie stało się PAID (mail, R13);
// `ignored` to zdarzenie, które niczego nie zmieniło.
export type StripeEventOutcome = { kind: "paid"; orderNumber: string } | { kind: "ignored" }

// Zdarzenie Stripe z surowego ciała żądania, po sprawdzeniu podpisu nagłówka `stripe-signature` sekretem
// STRIPE_WEBHOOK_SECRET (R1). Brak nagłówka albo zły podpis -> null. Brak sekretu to błąd konfiguracji, nie
// zły podpis: rzuca.
export function verifyStripeEvent(payload: string, signature: string | null): Stripe.Event | null {
  const secret = env.STRIPE_WEBHOOK_SECRET
  if (secret === undefined) {
    throw new Error("Webhook Stripe nie jest skonfigurowany (STRIPE_WEBHOOK_SECRET).")
  }
  if (!signature) return null
  try {
    return Stripe.webhooks.constructEvent(payload, signature, secret)
  } catch (error) {
    if (error instanceof Stripe.errors.StripeSignatureVerificationError) return null
    throw error
  }
}

// Obsługa zweryfikowanego zdarzenia Stripe (R2, R6). Opłacona sesja Checkout zmienia zamówienie z
// `client_reference_id` z PENDING na PAID, bez względu na to, która z sesji zamówienia to była (D1).
export async function handleStripeEvent(event: Stripe.Event): Promise<StripeEventOutcome> {
  if (event.type === "checkout.session.completed" && event.data.object.payment_status === "paid") {
    const orderId = event.data.object.client_reference_id
    if (orderId) return markOrderPaid(event.id, orderId)
  }
  return { kind: "ignored" }
}

// Wiersz ProcessedStripeEvent i zmiana na PAID w jednej transakcji: oba albo żadne (R6, D11). Wiersz idzie
// pierwszy, więc powtórzone (także równoległe) zdarzenie trafia na istniejący klucz i niczego nie zmienia.
// Zamówienie, które nie jest już PENDING, kończy się błędem przejścia: transakcja cofa wtedy także wiersz.
async function markOrderPaid(eventId: string, orderId: string): Promise<StripeEventOutcome> {
  try {
    const orderNumber = await prisma.$transaction(async (tx) => {
      const number = await findOrderNumberById(tx, orderId)
      if (!number || !(await createProcessedStripeEvent(tx, eventId))) return null
      await changeStatus(orderId, "PAID", { reason: PAID_REASON, tx })
      return number
    })
    return orderNumber ? { kind: "paid", orderNumber } : { kind: "ignored" }
  } catch (error) {
    if (error instanceof AppError && error.code === "ORDER_INVALID_STATUS_TRANSITION") {
      return { kind: "ignored" }
    }
    throw error
  }
}
