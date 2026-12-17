import { useTranslations } from "next-intl"

import { formatVariantAttributes } from "@/features/cart/format-variant-attributes"
import { formatMoney } from "@/lib/money/format"

import type { OrderItemView } from "../types"

// Pozycje zamówienia ze snapshotów (R14): nagłówek i lista nazwa, atrybuty, ilość i cena jednostkowa.
export function OrderItems({ items }: { items: OrderItemView[] }) {
  const t = useTranslations()
  return (
    <>
      <h2 className="mt-12 text-xl font-semibold leading-7">{t("orders.details.items.title")}</h2>
      <ul className="mt-4 divide-y border-y">
        {items.map((item) => {
          const attributes = formatVariantAttributes(item.attributes)
          return (
            <li key={item.id} className="flex flex-col gap-1 py-6">
              <p className="text-base font-medium leading-6">{item.productName}</p>
              {attributes && (
                <p className="text-sm leading-5 text-muted-foreground">{attributes}</p>
              )}
              <p className="text-sm leading-5 text-muted-foreground">
                {t("orders.details.items.quantity", { quantity: item.quantity })}
              </p>
              <p className="text-sm leading-5 text-muted-foreground">
                {t("orders.details.items.unitPrice", { price: formatMoney(item.unitPrice) })}
              </p>
            </li>
          )
        })}
      </ul>
    </>
  )
}
