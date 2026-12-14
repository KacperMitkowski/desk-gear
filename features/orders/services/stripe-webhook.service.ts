import Stripe from "stripe"

import { env } from "@/env"
import { prisma } from "@/lib/db/prisma"
import { AppError } from "@/lib/errors/app-error"

import {
  createProcessedStripeEvent,
  findOrderNumberById,
  lockOrder,
} from "../repositories/order.repository"
import { changeStatus } from "./order.service"

// Powód zmiany zapisywany w historii statusów (R12.1, D6); autora brak, więc panel pokazuje "System".
const PAID_REASON = "Stripe: płatność potwierdzona"
const EXPIRED_REASON = "Stripe: sesja płatności wygasła"

// Wynik obsługi zdarzenia: `paid` niesie numer zamówienia, które właśnie stało się PAID (mail, R13);
// `cancelled` to zamówienie anulowane po wygaśnięciu sesji (bez maila, R14.1); `ignored` to zdarzenie,
// które niczego nie zmieniło.
export type StripeEventOutcome =
  | { kind: "paid"; orderNumber: string }
  | { kind: "cancelled"; orderNumber: string }
  | { kind: "ignored" }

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

// Obsługa zweryfikowanego zdarzenia Stripe (R2, R3, R6). Opłacona sesja Checkout zmienia zamówienie z
// `client_reference_id` z PENDING na PAID, bez względu na to, która z sesji zamówienia to była (D1).
// Wygaśnięcie sesji anuluje zamówienie PENDING tylko wtedy, gdy to jego ostatnia sesja (R3, R4).
// Rezygnacja na stronie Stripe nie wysyła żadnego zdarzenia, więc zamówienie czeka na wygaśnięcie (R5).
export async function handleStripeEvent(event: Stripe.Event): Promise<StripeEventOutcome> {
  if (event.type === "checkout.session.completed" && event.data.object.payment_status === "paid") {
    const orderId = event.data.object.client_reference_id
    if (orderId) return markOrderPaid(event.id, orderId)
  }
  if (event.type === "checkout.session.expired") {
    const orderId = event.data.object.client_reference_id
    if (orderId) return cancelExpiredOrder(event.id, orderId, event.data.object.id)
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

// Wygaśnięcie sesji Checkout (R3, R4, R12.2): wiersz zamówienia jest zablokowany do końca transakcji, więc
// równoległe opłacenie, nowa sesja z "Zapłać ponownie" ani powtórzona dostawa nie zmienią go między
// sprawdzeniem a zapisem. Tylko zamówienie PENDING, którego ostatnia sesja to ta wygasła, staje się CANCELLED
// ze zwrotem stanów (changeStatus); wiersz ProcessedStripeEvent, zmiana statusu i zwrot stanów zatwierdzają
// się razem albo wcale (R6, D11). Wygaśnięcie starszej sesji niczego nie zapisuje, tylko loguje (R4).
async function cancelExpiredOrder(
  eventId: string,
  orderId: string,
  sessionId: string,
): Promise<StripeEventOutcome> {
  return prisma.$transaction(async (tx): Promise<StripeEventOutcome> => {
    const order = await lockOrder(tx, orderId)
    if (!order || order.status !== "PENDING") return { kind: "ignored" }
    if (order.stripeCheckoutSessionId !== sessionId) {
      console.info("[stripe-webhook] Wygasła starsza sesja Checkout zamówienia, bez zmian", {
        eventId,
        orderNumber: order.orderNumber,
        sessionId,
      })
      return { kind: "ignored" }
    }
    if (!(await createProcessedStripeEvent(tx, eventId))) return { kind: "ignored" }
    await changeStatus(orderId, "CANCELLED", { reason: EXPIRED_REASON, tx })
    return { kind: "cancelled", orderNumber: order.orderNumber }
  })
}
