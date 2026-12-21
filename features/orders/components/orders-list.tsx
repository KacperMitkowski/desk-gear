import { useLocale, useTranslations } from "next-intl"
import Link from "next/link"

import type { Locale } from "@/i18n/locale"
import { formatDate } from "@/lib/date/format"
import { formatMoney } from "@/lib/money/format"
import { ROUTES } from "@/lib/routes"

import type { OrderListItem } from "../types"

const HEADER = "px-4 py-3 text-sm font-medium leading-5 text-muted-foreground"

// Lista zamówień klienta jako semantyczna tabela (R7, D4): wąski ekran przewija ją poziomo w opakowaniu,
// więc kolumny nie zawijają się w nieczytelny sposób. Numer to link do szczegółów (R8); do P2 prowadzi na 404 (R9).
export function OrdersList({ orders }: { orders: OrderListItem[] }) {
  const t = useTranslations()
  const locale = useLocale() as Locale
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[32rem] border-collapse text-left">
        <caption className="sr-only">{t("orders.list.tableLabel")}</caption>
        <thead>
          <tr className="border-b">
            <th scope="col" className={HEADER}>
              {t("orders.list.columns.number")}
            </th>
            <th scope="col" className={HEADER}>
              {t("orders.list.columns.date")}
            </th>
            <th scope="col" className={HEADER}>
              {t("orders.list.columns.status")}
            </th>
            <th scope="col" className={`${HEADER} text-right`}>
              {t("orders.list.columns.total")}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {orders.map((order) => (
            <tr key={order.orderNumber}>
              <th scope="row" className="px-4 py-4 text-base font-medium leading-6">
                <Link
                  href={ROUTES.ACCOUNT_ORDER(order.orderNumber)}
                  className="whitespace-nowrap underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  {order.orderNumber}
                </Link>
              </th>
              <td className="whitespace-nowrap px-4 py-4 text-base leading-6 tabular-nums">
                {formatDate(order.createdAt, locale)}
              </td>
              <td className="whitespace-nowrap px-4 py-4 text-base leading-6">
                {t(`orders.statuses.${order.status}`)}
              </td>
              <td className="whitespace-nowrap px-4 py-4 text-right text-base leading-6 tabular-nums">
                {formatMoney(order.total, locale)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
