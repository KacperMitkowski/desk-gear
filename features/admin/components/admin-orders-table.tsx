import Link from "next/link"

import type { AdminOrderListItem } from "@/features/orders/types"
import { t } from "@/i18n/translate"
import { formatDateTime } from "@/lib/date/format"
import { formatMoney } from "@/lib/money/format"
import { ROUTES } from "@/lib/routes"

const HEADER = "px-4 py-3 text-sm font-medium leading-5 text-muted-foreground"
const CELL = "whitespace-nowrap px-4 py-4 text-base leading-6"

// Lista zamówień panelu jako semantyczna tabela (R2, D1), jak lista klienta: wąski ekran przewija ją poziomo w
// opakowaniu. Numer to link do szczegółów, które do fazy P2 odpowiadają 404; data w Europe/Warsaw.
export function AdminOrdersTable({ orders }: { orders: AdminOrderListItem[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[40rem] border-collapse text-left">
        <caption className="sr-only">{t("admin.orders.tableLabel")}</caption>
        <thead>
          <tr className="border-b">
            <th scope="col" className={HEADER}>
              {t("admin.orders.columns.number")}
            </th>
            <th scope="col" className={HEADER}>
              {t("admin.orders.columns.date")}
            </th>
            <th scope="col" className={HEADER}>
              {t("admin.orders.columns.email")}
            </th>
            <th scope="col" className={HEADER}>
              {t("admin.orders.columns.status")}
            </th>
            <th scope="col" className={`${HEADER} text-right`}>
              {t("admin.orders.columns.total")}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {orders.map((order) => (
            <tr key={order.orderNumber}>
              <th scope="row" className={`${CELL} font-medium`}>
                <Link
                  href={ROUTES.ADMIN_ORDER(order.orderNumber)}
                  className="underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  {order.orderNumber}
                </Link>
              </th>
              <td className={`${CELL} tabular-nums`}>{formatDateTime(order.createdAt)}</td>
              <td className={CELL}>{order.email}</td>
              <td className={CELL}>{t(`orders.statuses.${order.status}`)}</td>
              <td className={`${CELL} text-right tabular-nums`}>{formatMoney(order.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
