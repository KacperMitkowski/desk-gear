"use server"

import { revalidatePath } from "next/cache"
import { after } from "next/server"

import { getCartContext } from "@/features/cart/context"
import { placeOrderSchema, type PlaceOrderInput } from "@/features/orders/schemas"
import { sendOrderConfirmation } from "@/features/orders/services/order-confirmation.service"
import { placeOrder } from "@/features/orders/services/order.service"
import { createStripeCheckoutForOrder, getStripe } from "@/features/payments/services/stripe-checkout.service"
import type { ActionResult } from "@/lib/actions/action-result"
import { toActionResult } from "@/lib/actions/to-action-result"
import { clearGuestCartCookie } from "@/lib/cart/guest-cookie"
import { setOrderCookie } from "@/lib/orders/order-cookie"
import { ROUTES } from "@/lib/routes"
import { toMoney } from "@/lib/money/types"

// Kraj (także faktury) i dostawa są stałe (D1, D3, D7): klient ich nie wybiera; nazwa "Kurier" żyje tylko w i18n.
const SHIPPING_COUNTRY = "Polska"
const SHIPPING_METHOD = "COURIER"
const SHIPPING_COST = toMoney("0.00")

// Złożenie zamówienia z koszyka gościa albo zalogowanego (R1, R10): kontekst, walidacja, serwis (transakcja),
// po sukcesie cookie gościa: koszyk skasowany (R12), numer zamówienia na 24 h (R13); odświeżenie layoutu,
// żeby badge w headerze pokazał 0 (R14). Mail z potwierdzeniem idzie przez `after()`, już po odpowiedzi (R1, R2);
// jego porażka jest tylko logowana w serwisie i nie rusza zamówienia (R10). Zwraca URL podziękowania, bez redirectu (R15).
export async function placeOrderAction(input: PlaceOrderInput): Promise<ActionResult<string>> {
  return toActionResult(async () => {
    const ctx = await getCartContext()
    const data = placeOrderSchema.parse(input)

    const { orderId, orderNumber, total, currency } = await placeOrder(ctx, {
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

    // #73 (P1): zamówienie zostaje PENDING; klient płaci na Stripe Checkout.
    // Sukces/anulowanie rozstrzyga webhook, nie ten redirect. Bez skonfigurowanego
    // Stripe wracamy na stronę podziękowania (dev bez kluczy).
    if (getStripe()) {
      const { url } = await createStripeCheckoutForOrder({
        orderId,
        orderNumber,
        totalGross: total,
        currency,
      })
      return url
    }
    return ROUTES.CHECKOUT_THANK_YOU(orderNumber)
  })
}
