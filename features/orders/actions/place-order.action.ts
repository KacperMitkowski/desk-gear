"use server"

import { revalidatePath } from "next/cache"
import { after } from "next/server"

import { getCartContext } from "@/features/cart/context"
import { placeOrderSchema, type PlaceOrderInput } from "@/features/orders/schemas"
import { createCheckoutSession } from "@/features/orders/services/checkout-session.service"
import { sendOrderConfirmation } from "@/features/orders/services/order-confirmation.service"
import { placeOrder } from "@/features/orders/services/order.service"
import type { ActionResult } from "@/lib/actions/action-result"
import { toActionResult } from "@/lib/actions/to-action-result"
import { clearGuestCartCookie } from "@/lib/cart/guest-cookie"
import { toMoney } from "@/lib/money/types"
import { reportError } from "@/lib/observability/report-error"
import { setOrderCookie } from "@/lib/orders/order-cookie"
import { ROUTES } from "@/lib/routes"
import { getStripeClient } from "@/lib/stripe/stripe-client"

// Kraj (także faktury) i dostawa są stałe (D1, D3, D7): klient ich nie wybiera; nazwa "Kurier" żyje tylko w i18n.
const SHIPPING_COUNTRY = "Polska"
const SHIPPING_METHOD = "COURIER"
const SHIPPING_COST = toMoney("0.00")
// Parametr zapytania strony płatności, który włącza komunikat o problemie z płatnością; czyta go app/checkout/[orderNumber]/payment/page.tsx.
const PAYMENT_PROBLEM_PARAM = "paymentProblem"

// Złożenie zamówienia z koszyka gościa albo zalogowanego (R1, R10): kontekst, walidacja, serwis (transakcja),
// po sukcesie cookie gościa: koszyk skasowany (R12), numer zamówienia na 24 h (R13); odświeżenie layoutu,
// żeby badge w headerze pokazał 0 (R14). Mail z potwierdzeniem idzie przez `after()`, już po odpowiedzi (R1, R2);
// jego porażka jest tylko logowana w serwisie i nie rusza zamówienia (R10). Sesja Stripe Checkout powstaje dopiero
// po zatwierdzeniu transakcji i po zaplanowaniu maila (R3, R5); akcja zwraca jej URL, bez redirectu (R4).
export async function placeOrderAction(input: PlaceOrderInput): Promise<ActionResult<string>> {
  return toActionResult(async () => {
    // Bez STRIPE_SECRET_KEY zamówienie nie powstaje (R6, D7): klient rzuca przed transakcją, a toActionResult
    // zamienia to na błąd serwera z traceId i raportem do Sentry.
    getStripeClient()
    const ctx = await getCartContext()
    const data = placeOrderSchema.parse(input)

    const { orderNumber } = await placeOrder(ctx, {
      email: data.email,
      shippingMethod: SHIPPING_METHOD,
      shippingCost: SHIPPING_COST,
      shippingAddress: { ...data.shippingAddress, country: SHIPPING_COUNTRY },
      ...(data.invoiceRequired
        ? {
            invoiceRequired: true,
            vatId: data.vatId,
            billingAddress: { ...data.billingAddress, country: SHIPPING_COUNTRY },
          }
        : { invoiceRequired: false }),
    })

    if (ctx.kind === "guest") {
      await clearGuestCartCookie()
      await setOrderCookie(orderNumber)
    }

    revalidatePath(ROUTES.HOME, "layout")
    after(() => sendOrderConfirmation(orderNumber))

    // Porażka utworzenia sesji (np. przerwa w działaniu Stripe) nie cofa zamówienia: zostaje PENDING z zarezerwowanym
    // stanem, błąd idzie do Sentry, a klient trafia na stronę płatności z flagą problemu i "Zapłać ponownie" (R7, D8).
    try {
      return await createCheckoutSession(orderNumber)
    } catch (error) {
      console.error("[checkout-session] Nie udało się utworzyć sesji Stripe", {
        orderNumber,
        error,
      })
      await reportError(error, { source: "checkout-session", orderNumber })
      return `${ROUTES.CHECKOUT_PAYMENT(orderNumber)}?${PAYMENT_PROBLEM_PARAM}=1`
    }
  })
}
