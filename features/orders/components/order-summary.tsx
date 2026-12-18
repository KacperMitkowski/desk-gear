import { useLocale, useTranslations } from "next-intl"

import type { Locale } from "@/i18n/locale"
import { formatMoney } from "@/lib/money/format"

import type { OrderView } from "../types"

type OrderSummaryProps = Pick<OrderView, "subtotal" | "shipping" | "total" | "shippingMethod">

// Podsumowanie kwot zamówienia (R8, R14). Nazwa sposobu dostawy z tekstów; bez tłumaczenia zostaje zapisana wartość (R8).
export function OrderSummary({ subtotal, shipping, total, shippingMethod }: OrderSummaryProps) {
  const t = useTranslations()
  const locale = useLocale() as Locale
  const shippingMethodKey = `orders.details.shippingMethods.${shippingMethod}`

  return (
    <>
      <h2 className="mt-12 text-xl font-semibold leading-7">{t("orders.details.summary.title")}</h2>
      <dl className="mt-4 grid max-w-[65ch] grid-cols-[1fr_auto] gap-x-8 gap-y-2">
        <dt className="text-base leading-6">{t("orders.details.summary.subtotal")}</dt>
        <dd className="text-right text-base leading-6 tabular-nums">
          {formatMoney(subtotal, locale)}
        </dd>
        <dt className="text-base leading-6">
          {t("orders.details.summary.shipping", {
            method: t.has(shippingMethodKey) ? t(shippingMethodKey) : shippingMethod,
          })}
        </dt>
        <dd className="text-right text-base leading-6 tabular-nums">
          {formatMoney(shipping, locale)}
        </dd>
        <dt className="pt-2 text-xl font-semibold leading-7">
          {t("orders.details.summary.total")}
        </dt>
        <dd className="pt-2 text-right text-xl font-semibold leading-7 tabular-nums">
          {formatMoney(total, locale)}
        </dd>
      </dl>
    </>
  )
}
