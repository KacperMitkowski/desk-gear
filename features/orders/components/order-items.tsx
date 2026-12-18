import { useLocale, useTranslations } from "next-intl"

import { formatVariantAttributes } from "@/features/cart/format-variant-attributes"
import type { Locale } from "@/i18n/locale"
import { formatMoney } from "@/lib/money/format"
import type { Translate } from "@/lib/validation/resolve-error-message"

import type { OrderItemView } from "../types"

// Pozycje zamówienia ze snapshotów (R14): nagłówek i lista nazwa, atrybuty, ilość i cena jednostkowa.
// Etykiety atrybutów i „Tak”/„Nie” idą w języku providera: w sklepie to język żądania, w panelu admina polski.
// Komponent bez dyrektywy (serwerowy w sklepie, kliencki w panelu), więc nie używa hooka `useErrorTranslator`:
// własny tłumacz zwraca sam klucz, gdy tekstu pod nim brak, bez błędu w konsoli (`t.has`).
export function OrderItems({ items }: { items: OrderItemView[] }) {
  const t = useTranslations()
  const locale = useLocale() as Locale
  const translate: Translate = (key, params) =>
    t.has(key) && typeof t.raw(key) === "string"
      ? t(key, params as Record<string, string | number | Date>)
      : key
  return (
    <>
      <h2 className="mt-12 text-xl font-semibold leading-7">{t("orders.details.items.title")}</h2>
      <ul className="mt-4 divide-y border-y">
        {items.map((item) => {
          const attributes = formatVariantAttributes(item.attributes, translate)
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
                {t("orders.details.items.unitPrice", {
                  price: formatMoney(item.unitPrice, locale),
                })}
              </p>
            </li>
          )
        })}
      </ul>
    </>
  )
}
