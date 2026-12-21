import { AlertCircle } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"
import { getTranslations } from "next-intl/server"

import { Button } from "@/components/ui/button"
import { OrderItems } from "@/features/orders/components/order-items"
import { OrderSummary } from "@/features/orders/components/order-summary"
import { RetryPaymentButton } from "@/features/orders/components/retry-payment-button"
import { getOrderForViewer } from "@/features/orders/services/order.service"
import type { OrderViewer } from "@/features/orders/types"
import { auth } from "@/lib/auth/auth"
import { readOrderCookie } from "@/lib/orders/order-cookie"
import { ROUTES } from "@/lib/routes"
import { firstValue, type SearchParams } from "@/lib/url/search-params"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations()
  return { title: `${t("checkout.payment.metaTitle")} | DeskGear` }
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
  searchParams,
}: {
  params: Promise<{ orderNumber: string }>
  searchParams: Promise<SearchParams>
}) {
  const t = await getTranslations()
  const { orderNumber } = await params
  // Flaga z `placeOrderAction`, gdy sesji Stripe nie udało się utworzyć po zapisaniu zamówienia (R7); tylko PENDING ją pokazuje.
  const paymentProblem = firstValue((await searchParams).paymentProblem) === "1"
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
      {paymentProblem && (
        <p
          role="alert"
          className="mt-4 flex max-w-[65ch] items-start gap-2 text-base font-medium leading-6 text-destructive"
        >
          <AlertCircle aria-hidden="true" className="mt-1 size-4 shrink-0" />
          {t("checkout.payment.problem")}
        </p>
      )}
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
