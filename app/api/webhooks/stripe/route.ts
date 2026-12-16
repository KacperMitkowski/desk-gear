import { after } from "next/server"

import { sendOrderConfirmation } from "@/features/orders/services/order-confirmation.service"
import {
  handleStripeEvent,
  verifyStripeEvent,
} from "@/features/orders/services/stripe-webhook.service"
import { reportError } from "@/lib/observability/report-error"

// Podpis Stripe liczy się na surowym ciele żądania i kryptografii Node (Constraints).
export const runtime = "nodejs"

// Webhook Stripe (R1-R3): zdarzenie bez ważnego podpisu -> 400 bez żadnej zmiany. Po zapisaniu zmiany na PAID
// mail z potwierdzeniem idzie przez `after()`, więc odpowiedź 200 na niego nie czeka (R13, D7). Anulowanie po
// wygaśnięciu sesji nie wysyła maila (R14.1). Nieoczekiwany błąd albo brak STRIPE_WEBHOOK_SECRET: log,
// zgłoszenie do Sentry i 500, żeby Stripe ponowił zdarzenie (R10, R11, D2, D5); transakcje obsługi cofają
// wtedy zamówienie i wiersz ProcessedStripeEvent.
export async function POST(request: Request): Promise<Response> {
  try {
    const payload = await request.text()
    const event = verifyStripeEvent(payload, request.headers.get("stripe-signature"))
    if (!event) return Response.json({ error: "Invalid signature" }, { status: 400 })

    const outcome = await handleStripeEvent(event)
    if (outcome.kind === "paid") after(() => sendOrderConfirmation(outcome.orderNumber))
    return Response.json({ received: true })
  } catch (error) {
    console.error("[stripe-webhook] Obsługa zdarzenia nie powiodła się", error)
    await reportError(error, { source: "stripe-webhook" })
    return Response.json({ error: "Webhook failed" }, { status: 500 })
  }
}
