import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"
import { getLocale, getTranslations } from "next-intl/server"

import { OrderInvoiceEntry } from "@/features/orders/components/order-invoice-entry"
import { OrderItems } from "@/features/orders/components/order-items"
import { OrderShippingAddress } from "@/features/orders/components/order-shipping-address"
import { OrderStatusHistory } from "@/features/orders/components/order-status-history"
import { OrderSummary } from "@/features/orders/components/order-summary"
import { getOrderForViewer } from "@/features/orders/services/order.service"
import type { Locale } from "@/i18n/locale"
import { auth } from "@/lib/auth/auth"
import { formatDateTime } from "@/lib/date/format"
import { ROUTES } from "@/lib/routes"

type PageProps = { params: Promise<{ orderNumber: string }> }

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { orderNumber } = await params
  const t = await getTranslations()
  return { title: `${t("orders.details.title", { orderNumber })} | DeskGear` }
}

// Szczegóły zamówienia klienta (R1-R10): czytane po stronie serwera z serwisu, wyłącznie z widzem `user` (R2, D5):
// cookie zamówienia gościa nie daje tu dostępu, a cudze, gościa i nieistniejące zamówienie to to samo globalne 404.
// Dostęp zalogowanym pilnuje proxy; brak id użytkownika w sesji tu to przekierowanie na logowanie (R3, D9).
export default async function AccountOrderDetailsPage({ params }: PageProps) {
  const t = await getTranslations()
  const locale = (await getLocale()) as Locale
  const { orderNumber } = await params
  const userId = (await auth())?.user?.id
  if (!userId)
    redirect(`${ROUTES.LOGIN}?callbackUrl=${encodeURIComponent(ROUTES.ACCOUNT_ORDER(orderNumber))}`)
  const order = await getOrderForViewer(orderNumber, { kind: "user", userId })

  return (
    <div className="mx-auto w-full max-w-[1280px] px-4 py-8 sm:px-6 md:py-12">
      <Link
        href={`${ROUTES.ACCOUNT_ORDERS}?page=1`}
        className="text-sm leading-5 text-muted-foreground underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        {t("orders.details.back")}
      </Link>
      <h1 className="mt-4 text-balance text-2xl font-bold leading-8 tracking-tight">
        {t("orders.details.title", { orderNumber: order.orderNumber })}
      </h1>

      <dl className="mt-8 grid max-w-[65ch] gap-4 sm:grid-cols-[auto_1fr] sm:gap-x-8">
        <dt className="text-sm leading-5 text-muted-foreground">
          {t("orders.details.orderNumber")}
        </dt>
        <dd className="text-base font-semibold leading-6">{order.orderNumber}</dd>
        <dt className="text-sm leading-5 text-muted-foreground">{t("orders.details.createdAt")}</dt>
        <dd className="text-base leading-6 tabular-nums">
          {formatDateTime(order.createdAt, locale)}
        </dd>
        <dt className="text-sm leading-5 text-muted-foreground">{t("orders.details.status")}</dt>
        <dd className="text-base font-semibold leading-6">
          {t(`orders.statuses.${order.status}`)}
        </dd>
        <dt className="text-sm leading-5 text-muted-foreground">{t("orders.details.email")}</dt>
        <dd className="break-all text-base leading-6">{order.email}</dd>
        <OrderShippingAddress address={order.shippingAddress} />
        <OrderInvoiceEntry
          invoice={order.invoice}
          orderNumber={order.orderNumber}
          status={order.status}
        />
      </dl>

      <OrderItems items={order.items} />

      <OrderSummary
        subtotal={order.subtotal}
        shipping={order.shipping}
        total={order.total}
        shippingMethod={order.shippingMethod}
      />

      <OrderStatusHistory history={order.statusHistory} />
    </div>
  )
}
