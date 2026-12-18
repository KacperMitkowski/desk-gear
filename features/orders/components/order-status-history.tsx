import { useLocale, useTranslations } from "next-intl"

import type { Locale } from "@/i18n/locale"
import { formatDateTime } from "@/lib/date/format"

import type { OrderStatusEntry } from "../types"

// Historia statusów zamówienia (R9, R10): lista uporządkowana w kolejności z odczytu (od najstarszej zmiany),
// każdy wpis to nazwa nowego statusu w języku żądania i czas zmiany; bez powodu i autora. Bez zmian: sam tekst.
export function OrderStatusHistory({ history }: { history: OrderStatusEntry[] }) {
  const t = useTranslations()
  const locale = useLocale() as Locale
  return (
    <>
      <h2 className="mt-12 text-xl font-semibold leading-7">
        {t("orders.details.statusHistory.title")}
      </h2>
      {history.length === 0 ? (
        <p className="mt-4 text-base leading-6 text-muted-foreground">
          {t("orders.details.statusHistory.empty")}
        </p>
      ) : (
        <ol className="mt-4 divide-y border-y">
          {history.map((entry, index) => (
            <li
              key={index}
              className="flex flex-col gap-1 py-4 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4"
            >
              <span className="text-base font-medium leading-6">
                {t(`orders.statuses.${entry.status}`)}
              </span>
              <span className="text-sm leading-5 tabular-nums text-muted-foreground">
                {formatDateTime(entry.changedAt, locale)}
              </span>
            </li>
          ))}
        </ol>
      )}
    </>
  )
}
