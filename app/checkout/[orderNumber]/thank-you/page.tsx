import type { Metadata } from "next"
import Link from "next/link"

import { Button } from "@/components/ui/button"
import { formatVariantAttributes } from "@/features/cart/format-variant-attributes"
import { ThankYouInvoiceEntry } from "@/features/checkout/components/thank-you-invoice-entry"
import { getOrderForViewer } from "@/features/orders/services/order.service"
import type { OrderViewer } from "@/features/orders/types"
import { t } from "@/i18n/translate"
import { auth } from "@/lib/auth/auth"
import { formatMoney } from "@/lib/money/format"
import { readOrderCookie } from "@/lib/orders/order-cookie"
import { ROUTES } from "@/lib/routes"

export const metadata: Metadata = {
  title: `${t("checkout.thankYou.metaTitle")} | DeskGear`,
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
  const { orderNumber } = await params
  const order = await getOrderForViewer(orderNumber, await getViewer())
  const address = order.shippingAddress
  const shippingMethodKey = `checkout.thankYou.shippingMethods.${order.shippingMethod}`
  const shippingMethod = t(shippingMethodKey)

  return (
    <div className="mx-auto w-full max-w-[1280px] px-4 py-8 sm:px-6 md:py-12">
      <h1 className="text-balance text-2xl font-bold leading-8 tracking-tight">
        {t("checkout.thankYou.title")}
      </h1>

      <dl className="mt-8 grid max-w-[65ch] gap-4 sm:grid-cols-[auto_1fr] sm:gap-x-8">
        <dt className="text-sm leading-5 text-muted-foreground">
          {t("checkout.thankYou.orderNumber")}
        </dt>
        <dd className="text-base font-semibold leading-6">{order.orderNumber}</dd>
        <dt className="text-sm leading-5 text-muted-foreground">{t("checkout.thankYou.status")}</dt>
        <dd className="text-base font-semibold leading-6">
          {t(`checkout.thankYou.statuses.${order.status}`)}
        </dd>
        <dt className="text-sm leading-5 text-muted-foreground">{t("checkout.thankYou.email")}</dt>
        <dd className="break-all text-base leading-6">{order.email}</dd>
        <dt className="text-sm leading-5 text-muted-foreground">
          {t("checkout.thankYou.shippingAddress")}
        </dt>
        <dd className="text-base leading-6">
          <address className="not-italic">
            <p>{address.fullName}</p>
            <p>{address.line1}</p>
            {address.line2 && <p>{address.line2}</p>}
            <p>
              {t("checkout.thankYou.address.postalCity", {
                postalCode: address.postalCode,
                city: address.city,
              })}
            </p>
            <p>{address.country}</p>
          </address>
        </dd>
        <ThankYouInvoiceEntry invoice={order.invoice} />
      </dl>

      <h2 className="mt-12 text-xl font-semibold leading-7">
        {t("checkout.thankYou.items.title")}
      </h2>
      <ul className="mt-4 divide-y border-y">
        {order.items.map((item) => {
          const attributes = formatVariantAttributes(item.attributes)
          return (
            <li key={item.id} className="flex flex-col gap-1 py-6">
              <p className="text-base font-medium leading-6">{item.productName}</p>
              {attributes && (
                <p className="text-sm leading-5 text-muted-foreground">{attributes}</p>
              )}
              <p className="text-sm leading-5 text-muted-foreground">
                {t("checkout.thankYou.items.quantity", { quantity: item.quantity })}
              </p>
              <p className="text-sm leading-5 text-muted-foreground">
                {t("checkout.thankYou.items.unitPrice", { price: formatMoney(item.unitPrice) })}
              </p>
            </li>
          )
        })}
      </ul>

      <h2 className="mt-12 text-xl font-semibold leading-7">
        {t("checkout.thankYou.summary.title")}
      </h2>
      <dl className="mt-4 grid max-w-[65ch] grid-cols-[1fr_auto] gap-x-8 gap-y-2">
        <dt className="text-base leading-6">{t("checkout.thankYou.summary.subtotal")}</dt>
        <dd className="text-right text-base leading-6 tabular-nums">
          {formatMoney(order.subtotal)}
        </dd>
        <dt className="text-base leading-6">
          {t("checkout.thankYou.summary.shipping", {
            method: shippingMethod === shippingMethodKey ? order.shippingMethod : shippingMethod,
          })}
        </dt>
        <dd className="text-right text-base leading-6 tabular-nums">
          {formatMoney(order.shipping)}
        </dd>
        <dt className="pt-2 text-xl font-semibold leading-7">
          {t("checkout.thankYou.summary.total")}
        </dt>
        <dd className="pt-2 text-right text-xl font-semibold leading-7 tabular-nums">
          {formatMoney(order.total)}
        </dd>
      </dl>

      <div className="mt-8">
        <Button asChild size="lg" className="h-11 px-8">
          <Link href={ROUTES.PRODUCTS}>{t("checkout.thankYou.continueShopping")}</Link>
        </Button>
      </div>
    </div>
  )
}
