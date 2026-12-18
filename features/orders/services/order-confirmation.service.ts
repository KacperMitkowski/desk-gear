import { env } from "@/env"
import { createLocaleTranslator } from "@/i18n/translator"
import { isEmailEnabled, sendEmail } from "@/lib/email/resend"
import { OrderConfirmationEmail } from "@/lib/email/templates/order-confirmation"
import { reportError } from "@/lib/observability/report-error"
import { ROUTES } from "@/lib/routes"

import { findOrderByNumber } from "../repositories/order.repository"
import { buildInvoicePdf } from "./invoice.service"

// Mail z potwierdzeniem złożonego zamówienia (R1, R3, R4), wysyłany na adres z zamówienia.
// Nigdy nie rzuca: zamówienie jest już zapisane, więc brak zamówienia, brak konfiguracji Resend
// i porażka wysyłki są tylko logowane, a brak zamówienia i porażka wysyłki także raportowane do Sentry (R8, R9, R10).
export async function sendOrderConfirmation(orderNumber: string): Promise<void> {
  try {
    const order = await findOrderByNumber(orderNumber)
    if (!order) {
      console.error(`[order-confirmation] Nie znaleziono zamówienia ${orderNumber}`)
      await reportError(new Error(`Nie znaleziono zamówienia ${orderNumber}`), {
        source: "order-confirmation",
      })
      return
    }

    if (!isEmailEnabled()) {
      if (env.NODE_ENV !== "production")
        console.info(
          `[order-confirmation] Resend nie jest skonfigurowany, pomijam mail dla zamówienia ${orderNumber} do ${order.email}`,
        )
      return
    }

    // Link tylko dla zamówienia z kontem (R6): gość nie ma do niego dostępu z maila.
    const orderUrl =
      order.userId === null ? null : `${env.AUTH_URL}${ROUTES.ACCOUNT_ORDER(order.orderNumber)}`
    // Zamówienie z fakturą niesie jej PDF w załączniku i numer w treści (R1, R3); bez rekordu faktury mail jest jak dotąd (R5).
    // Gdy PDF się nie wygeneruje, mail idzie bez załącznika i bez zdania o fakturze, a błąd jest logowany i raportowany (R4, D3).
    let invoicePdf: Awaited<ReturnType<typeof buildInvoicePdf>> = null
    try {
      invoicePdf = await buildInvoicePdf(order)
    } catch (error) {
      console.error(
        `[order-confirmation] Nie udało się wygenerować faktury PDF dla zamówienia ${orderNumber}`,
        error,
      )
      await reportError(error, { source: "order-confirmation" })
    }
    await sendEmail({
      to: order.email,
      subject: createLocaleTranslator(order.locale)("orders.confirmationEmail.subject", {
        orderNumber: order.orderNumber,
      }),
      react: OrderConfirmationEmail({
        order,
        orderUrl,
        invoiceNumber: invoicePdf && order.invoice ? order.invoice.number : null,
      }),
      ...(invoicePdf
        ? { attachments: [{ filename: invoicePdf.fileName, content: invoicePdf.content }] }
        : {}),
    })
  } catch (error) {
    console.error("[order-confirmation] Nie udało się wysłać maila", { orderNumber, error })
    await reportError(error, { source: "order-confirmation" })
  }
}
