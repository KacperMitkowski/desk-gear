import Stripe from "stripe"

import { env } from "@/env"
import { prisma } from "@/lib/db/prisma"

// #73 (P1): Stripe Checkout Session dla zamówienia PENDING. Klient wraca na
// /checkout/[orderNumber]/thank-you po sukcesie; anulowanie wraca na checkout
// z możliwością ponowienia. Status zamówienia zmienia TYLKO webhook (P2) —
// nigdy redirect ani utworzenie sesji.
let cached: Stripe | null = null

export function getStripe(): Stripe | null {
  if (!env.STRIPE_SECRET_KEY) return null
  cached ??= new Stripe(env.STRIPE_SECRET_KEY)
  return cached
}

export async function createStripeCheckoutForOrder(input: {
  orderId: string
  orderNumber: string
  totalGross: string
  currency: string
}): Promise<{ url: string; sessionId: string }> {
  const stripe = getStripe()
  if (!stripe) throw new Error("STRIPE_SECRET_KEY is not configured")

  const baseUrl = env.AUTH_URL.replace(/\/$/, "")
  const amountCents = Math.round(Number(input.totalGross) * 100)
  if (!Number.isFinite(amountCents) || amountCents <= 0) {
    throw new Error(`Invalid order total for Stripe Checkout: ${input.totalGross}`)
  }

  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: input.currency.toLowerCase(),
          unit_amount: amountCents,
          product_data: { name: `Zamówienie ${input.orderNumber}` },
        },
      },
    ],
    success_url: `${baseUrl}/checkout/${input.orderNumber}/thank-you?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${baseUrl}/checkout?cancelled=${input.orderNumber}`,
    metadata: { orderNumber: input.orderNumber, orderId: input.orderId },
    payment_intent_data: { metadata: { orderNumber: input.orderNumber } },
  })

  if (!session.url) throw new Error("Stripe Checkout session has no URL")

  await prisma.stripeCheckoutSession.upsert({
    where: { orderId: input.orderId },
    create: { orderId: input.orderId, sessionId: session.id },
    update: { sessionId: session.id },
  })

  return { url: session.url, sessionId: session.id }
}
