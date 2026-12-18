import { env } from "@/env"
import { formatVariantAttributes } from "@/features/cart/format-variant-attributes"
import { createLocaleTranslator } from "@/i18n/translator"
import { AppErrors } from "@/lib/errors/app-error"
import { getStripeClient } from "@/lib/stripe/stripe-client"
import { ROUTES } from "@/lib/routes"

import { findOrderByNumber, saveCheckoutSessionId } from "../repositories/order.repository"

// Sesja Checkout wygasa po 30 minutach (D4). Stripe odrzuca expires_at krótszy niż 30 minut od chwili
// utworzenia sesji, a wartość liczymy przed żądaniem, więc dodajemy minutę zapasu na jego drogę.
const SESSION_TTL_SECONDS = 30 * 60
const SESSION_TTL_MARGIN_SECONDS = 60

// "19.99" -> 1999: grosze jako liczba całkowita, bez floatów (Money ma zawsze dwa miejsca po kropce).
function toGrosze(amount: string): number {
  return Number(amount.replace(".", ""))
}

// Tworzy sesję Stripe Checkout dla zapisanego zamówienia (R3, D4, D5) i zapisuje jej id w zamówieniu.
// Woła Stripe poza transakcją zamówienia: zamówienie musi już istnieć. Każda pozycja to osobna linia
// (nazwa produktu z wariantem, cena brutto w groszach, ilość); dostawa 0,00 zł nie jest linią.
// Zwraca adres strony płatności Stripe; porażka wywołania Stripe rzuca, zamówienie zostaje PENDING.
export async function createCheckoutSession(orderNumber: string): Promise<string> {
  const order = await findOrderByNumber(orderNumber)
  if (!order) throw new Error(`Nie znaleziono zamówienia ${orderNumber}`)

  // Strona płatności i etykiety atrybutów idą w języku zamówienia (R14, R15), nie w języku bieżącego żądania.
  const translate = createLocaleTranslator(order.locale)
  const session = await getStripeClient().checkout.sessions.create({
    mode: "payment",
    allowed_payment_method_types: ["card"],
    locale: order.locale,
    customer_email: order.email,
    client_reference_id: order.id,
    expires_at: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS + SESSION_TTL_MARGIN_SECONDS,
    success_url: `${env.AUTH_URL}${ROUTES.CHECKOUT_THANK_YOU(order.orderNumber)}`,
    cancel_url: `${env.AUTH_URL}${ROUTES.CHECKOUT_PAYMENT(order.orderNumber)}`,
    line_items: order.items.map((item) => {
      const attributes = formatVariantAttributes(item.attributes, translate)
      return {
        quantity: item.quantity,
        price_data: {
          currency: "pln",
          unit_amount: toGrosze(item.unitPrice),
          product_data: {
            name: attributes ? `${item.productName} (${attributes})` : item.productName,
          },
        },
      }
    }),
  })
  if (!session.url) throw new Error(`Stripe nie zwrócił adresu sesji dla zamówienia ${orderNumber}`)

  // Zamówienie przestało być PENDING między odczytem a zapisem: adresu płatności za nie nie zwracamy.
  if (!(await saveCheckoutSessionId(order.id, session.id))) {
    throw AppErrors.orderInvalidStatusTransition(order.status, "PENDING")
  }
  return session.url
}
