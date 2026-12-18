import type { AdminOrderStatusEntry } from "@/features/orders/types"
import { createLocaleTranslator } from "@/i18n/translator"
import { formatDateTime } from "@/lib/date/format"

// Panel jest po polsku bez względu na język żądania (D2): tłumacz z jawnym językiem.
const t = createLocaleTranslator("pl")

// Historia statusów zamówienia w panelu (R9, R10, D2): jak widok klienta, ale każdy wpis niesie jeszcze autora zmiany,
// czyli jego e-mail albo „System” dla wpisu bez autora. Bez wpisów sekcja zostaje z nagłówkiem i tekstem widoku klienta (D9).
export function AdminOrderStatusHistory({ history }: { history: AdminOrderStatusEntry[] }) {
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
              <span className="flex flex-col gap-1 text-sm leading-5 text-muted-foreground sm:flex-row sm:gap-4">
                <span className="tabular-nums">{formatDateTime(entry.changedAt, "pl")}</span>
                <span className="break-all">
                  {entry.authorEmail ?? t("admin.orders.details.statusHistory.system")}
                </span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </>
  )
}
