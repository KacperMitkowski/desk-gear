import { NextResponse } from "next/server"
import type Stripe from "stripe"

import { env } from "@/env"
import { getStripe } from "@/features/payments/services/stripe-checkout.service"
import { handleStripeEvent } from "@/features/payments/services/stripe-webhook.service"

// #73: POST /api/webhooks/stripe — weryfikacja podpisu na surowym body,
// błędny podpis -> 400 (Stripe nie ponawia). Wyłącznie ta droga zmienia
// status zamówienia po płatności (PAID/CANCELLED przez changeStatus).
export async function POST(request: Request): Promise<NextResponse> {
  const stripe = getStripe()
  const webhookSecret = env.STRIPE_WEBHOOK_SECRET
  if (!stripe || !webhookSecret) {
    return NextResponse.json({ error: "Stripe webhook not configured" }, { status: 500 })
  }

  const signature = request.headers.get("stripe-signature")
  if (!signature) {
    return NextResponse.json({ error: "Missing stripe-signature" }, { status: 400 })
  }

  const rawBody = await request.text()
  let event: Stripe.Event
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret)
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 })
  }

  try {
    await handleStripeEvent(event)
  } catch (err) {
    // Błąd przetwarzania -> 500, Stripe ponowi dostawę (idempotencja chroni przed podwójnym efektem).
    console.error("Stripe webhook handler failed", err)
    return NextResponse.json({ error: "Webhook processing failed" }, { status: 500 })
  }

  return NextResponse.json({ received: true })
}
