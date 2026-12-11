import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"

import { Button } from "@/components/ui/button"
import { OrderItems } from "@/features/orders/components/order-items"
import { OrderSummary } from "@/features/orders/components/order-summary"
import { RetryPaymentButton } from "@/features/orders/components/retry-payment-button"
import { getOrderForViewer } from "@/features/orders/services/order.service"
import type { OrderViewer } from "@/features/orders/types"
import { t } from "@/i18n/translate"
import { auth } from "@/lib/auth/auth"
import { readOrderCookie } from "@/lib/orders/order-cookie"
import { ROUTES } from "@/lib/routes"

export const metadata: Metadata = {
  title: `${t("checkout.payment.metaTitle")} | DeskGear`,
}

// Kto pyta (R8): te same zasady dostępu co strona podziękowania, zalogowany po sesji, gość po podpisanym cookie.
async function getViewer(): Promise<OrderViewer> {
  const session = await auth()
  const userId = session?.user?.id
  if (userId) return { kind: "user", userId }
  return { kind: "guest", cookieOrderNumber: await readOrderCookie() }
}

// Strona płatności zamówienia (R8, D9): dostęp przez `getOrderForViewer` (reszta dostaje 404). Co widać, zależy od
// statusu: PENDING numer, pozycje, razem, komunikat i "Zapłać ponownie" (R8.1); CANCELLED komunikat i link do
// sklepu (R8.3); każdy inny status to już opłacone zamówienie, więc przekierowanie na podziękowanie (R8.2).
export default async function PaymentPage({
  params,
}: {
  params: Promise<{ orderNumber: string }>
}) {
  const { orderNumber } = await params
  const order = await getOrderForViewer(orderNumber, await getViewer())

  if (order.status === "CANCELLED") {
    return (
      <div className="mx-auto w-full max-w-[1280px] px-4 py-8 sm:px-6 md:py-12">
        <h1 className="text-balance text-2xl font-bold leading-8 tracking-tight">
          {t("checkout.payment.title")}
        </h1>
        <p className="mt-4 max-w-[65ch] text-base leading-6">{t("checkout.payment.cancelled")}</p>
        <div className="mt-8">
          <Button asChild size="lg" className="h-11 px-8">
            <Link href={ROUTES.PRODUCTS}>{t("checkout.payment.backToShop")}</Link>
          </Button>
        </div>
      </div>
    )
  }

  if (order.status !== "PENDING") redirect(ROUTES.CHECKOUT_THANK_YOU(order.orderNumber))

  return (
    <div className="mx-auto w-full max-w-[1280px] px-4 py-8 sm:px-6 md:py-12">
      <h1 className="text-balance text-2xl font-bold leading-8 tracking-tight">
        {t("checkout.payment.title")}
      </h1>
      <p className="mt-4 max-w-[65ch] text-base leading-6">{t("checkout.payment.unfinished")}</p>

      <dl className="mt-8 grid max-w-[65ch] gap-4 sm:grid-cols-[auto_1fr] sm:gap-x-8">
        <dt className="text-sm leading-5 text-muted-foreground">
          {t("orders.details.orderNumber")}
        </dt>
        <dd className="text-base font-semibold leading-6">{order.orderNumber}</dd>
      </dl>

      <OrderItems items={order.items} />

      <OrderSummary
        subtotal={order.subtotal}
        shipping={order.shipping}
        total={order.total}
        shippingMethod={order.shippingMethod}
      />

      <div className="mt-8">
        <RetryPaymentButton orderNumber={order.orderNumber} />
      </div>
    </div>
  )
}
