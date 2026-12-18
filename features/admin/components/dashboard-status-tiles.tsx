import { Card, CardContent, CardDescription } from "@/components/ui/card"
import { createLocaleTranslator } from "@/i18n/translator"

const t = createLocaleTranslator("pl")

import type { StatusCount } from "../status-counts"

type DashboardStatusTilesProps = {
  statusCounts: StatusCount[]
}

// Sekcja „Zamówienia według statusu” (R5): kafelek na status w kolejności enuma, siatka 2 / 3 (md) / 6 (lg) kolumn (R7).
// Anatomia kafelka jak w kafelkach dziś / w tym tygodniu: mała wyciszona etykieta, pod nią duża liczba.
export function DashboardStatusTiles({ statusCounts }: DashboardStatusTilesProps) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-balance text-lg font-semibold leading-7 tracking-tight">
        {t("admin.dashboard.ordersByStatus")}
      </h2>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
        {statusCounts.map(({ status, count }) => (
          <Card key={status} className="gap-2">
            <CardContent className="flex flex-col gap-2">
              <CardDescription>{t(`orders.statuses.${status}`)}</CardDescription>
              <p className="text-3xl font-bold leading-9 tabular-nums">{count}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  )
}
