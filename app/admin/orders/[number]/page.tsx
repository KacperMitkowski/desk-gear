import type { Metadata } from "next"
import Link from "next/link"

import { AdminOrderStatusActions } from "@/features/admin/components/admin-order-status-actions"
import { AdminOrderStatusHistory } from "@/features/admin/components/admin-order-status-history"
import { OrderInvoiceEntry } from "@/features/orders/components/order-invoice-entry"
import { OrderItems } from "@/features/orders/components/order-items"
import { OrderShippingAddress } from "@/features/orders/components/order-shipping-address"
import { OrderSummary } from "@/features/orders/components/order-summary"
import { parseAdminOrderBack } from "@/features/orders/admin-order-back"
import { getOrderForAdmin } from "@/features/orders/services/order.service"
import { t } from "@/i18n/translate"
import { formatDateTime } from "@/lib/date/format"
import type { SearchParams } from "@/lib/url/search-params"

type PageProps = { params: Promise<{ number: string }>; searchParams?: Promise<SearchParams> }

// Tytuł karty to sam nagłówek strony (R7), bez dopisku „| DeskGear”, jak na liście panelu.
export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { number } = await params
  return { title: t("orders.details.title", { orderNumber: number }) }
}

// Szczegóły zamówienia w panelu (R1-R4, R7): czytane po stronie serwera z serwisu, bez Server Action. Dostęp pilnują
// proxy i layout panelu; nieznany numer to globalne 404. Strona stoi w obszarze treści panelu, bez zewnętrznego
// kontenera strony konta, a lista danych ma najwyżej 65ch. „Wróć do zamówień” prowadzi na listę z `back` (R6).
export default async function AdminOrderDetailsPage({ params, searchParams }: PageProps) {
  const { number } = await params
  const order = await getOrderForAdmin(number)
  const backHref = parseAdminOrderBack((await searchParams)?.back)

  return (
    <div>
      <Link
        href={backHref}
        className="text-sm leading-5 text-muted-foreground underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        {t("admin.orders.details.back")}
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
        <dd className="text-base leading-6 tabular-nums">{formatDateTime(order.createdAt)}</dd>
        <dt className="text-sm leading-5 text-muted-foreground">{t("orders.details.status")}</dt>
        <dd className="text-base font-semibold leading-6">
          {t(`orders.statuses.${order.status}`)}
        </dd>
        <dt className="text-sm leading-5 text-muted-foreground">{t("orders.details.email")}</dt>
        <dd className="break-all text-base leading-6">{order.email}</dd>
        <dt className="text-sm leading-5 text-muted-foreground">
          {t("admin.orders.details.customer")}
        </dt>
        <dd className="text-base leading-6">
          {t(
            order.hasAccount
              ? "admin.orders.details.customerAccount"
              : "admin.orders.details.customerGuest",
          )}
        </dd>
        <OrderShippingAddress address={order.shippingAddress} />
        <OrderInvoiceEntry
          invoice={order.invoice}
          orderNumber={order.orderNumber}
          status={order.status}
        />
      </dl>

      <AdminOrderStatusActions
        orderId={order.id}
        orderNumber={order.orderNumber}
        status={order.status}
      />

      <OrderItems items={order.items} />

      <OrderSummary
        subtotal={order.subtotal}
        shipping={order.shipping}
        total={order.total}
        shippingMethod={order.shippingMethod}
      />

      <AdminOrderStatusHistory history={order.statusHistory} />
    </div>
  )
}
