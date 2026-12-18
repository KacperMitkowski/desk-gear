import type { Metadata } from "next"
import Link from "next/link"
import { getTranslations } from "next-intl/server"

import { Button } from "@/components/ui/button"
import { OrderInvoiceEntry } from "@/features/orders/components/order-invoice-entry"
import { OrderItems } from "@/features/orders/components/order-items"
import { OrderPaymentPending } from "@/features/orders/components/order-payment-pending"
import { OrderShippingAddress } from "@/features/orders/components/order-shipping-address"
import { OrderSummary } from "@/features/orders/components/order-summary"
import { getOrderForViewer } from "@/features/orders/services/order.service"
import type { OrderViewer } from "@/features/orders/types"
import { auth } from "@/lib/auth/auth"
import { readOrderCookie } from "@/lib/orders/order-cookie"
import { ROUTES } from "@/lib/routes"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations()
  return { title: `${t("checkout.thankYou.metaTitle")} | DeskGear` }
}

// Kto pyta (R17): zalogowany po userId z sesji, gość po numerze z podpisanego cookie zamówienia (R13).
async function getViewer(): Promise<OrderViewer> {
  const session = await auth()
  const userId = session?.user?.id
  if (userId) return { kind: "user", userId }
  return { kind: "guest", cookieOrderNumber: await readOrderCookie() }
}

// Podziękowanie po złożeniu zamówienia (R16, D5): czytane po stronie serwera z serwisu; dostęp ma właściciel,
// reszta dostaje 404 z serwisu (R17). Pozycje pochodzą ze snapshotów zamówienia (R18).
export default async function ThankYouPage({
  params,
}: {
  params: Promise<{ orderNumber: string }>
}) {
  const t = await getTranslations()
  const { orderNumber } = await params
  const order = await getOrderForViewer(orderNumber, await getViewer())

  return (
    <div className="mx-auto w-full max-w-[1280px] px-4 py-8 sm:px-6 md:py-12">
      <h1 className="text-balance text-2xl font-bold leading-8 tracking-tight">
        {t("checkout.thankYou.title")}
      </h1>

      {order.status === "PENDING" && <OrderPaymentPending />}

      <dl className="mt-8 grid max-w-[65ch] gap-4 sm:grid-cols-[auto_1fr] sm:gap-x-8">
        <dt className="text-sm leading-5 text-muted-foreground">
          {t("orders.details.orderNumber")}
        </dt>
        <dd className="text-base font-semibold leading-6">{order.orderNumber}</dd>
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

      <div className="mt-8">
        <Button asChild size="lg" className="h-11 px-8">
          <Link href={ROUTES.PRODUCTS}>{t("checkout.thankYou.continueShopping")}</Link>
        </Button>
      </div>
    </div>
  )
}
