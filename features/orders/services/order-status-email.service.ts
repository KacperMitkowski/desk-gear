import { env } from "@/env"
import { createLocaleTranslator } from "@/i18n/translator"
import { isEmailEnabled, sendEmail } from "@/lib/email/resend"
import {
  OrderStatusEmail,
  orderStatusEmailKey,
  type OrderStatusEmailStatus,
} from "@/lib/email/templates/order-status"
import { reportError } from "@/lib/observability/report-error"
import { ROUTES } from "@/lib/routes"

import { findOrderById } from "../repositories/order.repository"

// Mail o wysyłce (SHIPPED) albo doręczeniu (DELIVERED) zamówienia, wysyłany na adres z zamówienia (R7),
// w języku zamówienia (R8), nie w języku żądania admina.
// Nigdy nie rzuca: status jest już zapisany, więc brak zamówienia, brak konfiguracji Resend i porażka
// wysyłki są tylko logowane, a brak zamówienia i porażka wysyłki także raportowane do Sentry (R5, R6).
export async function sendOrderStatusEmail(
  orderId: string,
  status: OrderStatusEmailStatus,
): Promise<void> {
  try {
    const order = await findOrderById(orderId)
    if (!order) {
      console.error(`[order-status-email] Nie znaleziono zamówienia ${orderId}`)
      await reportError(new Error(`Nie znaleziono zamówienia ${orderId}`), {
        source: "order-status-email",
      })
      return
    }

    if (!isEmailEnabled()) {
      if (env.NODE_ENV !== "production")
        console.info(
          `[order-status-email] Resend nie jest skonfigurowany, pomijam mail ${status} dla zamówienia ${order.orderNumber} do ${order.email}`,
        )
      return
    }

    // Przycisk tylko dla zamówienia z kontem (R9): gość nie ma do niego dostępu z maila.
    const orderUrl =
      order.userId === null ? null : `${env.AUTH_URL}${ROUTES.ACCOUNT_ORDER(order.orderNumber)}`
    await sendEmail({
      to: order.email,
      subject: createLocaleTranslator(order.locale)(`${orderStatusEmailKey(status)}.subject`, {
        orderNumber: order.orderNumber,
      }),
      react: OrderStatusEmail({ order, status, orderUrl }),
    })
  } catch (error) {
    console.error("[order-status-email] Nie udało się wysłać maila", { orderId, status, error })
    await reportError(error, { source: "order-status-email" })
  }
}
