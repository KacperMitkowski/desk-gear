import { Card, CardContent, CardDescription } from "@/components/ui/card"
import { createLocaleTranslator } from "@/i18n/translator"

const t = createLocaleTranslator("pl")

type DashboardOrderTilesProps = {
  ordersToday: number
  ordersThisWeek: number
}

// Dwa kafelki KPI obok siebie (R1): etykieta mała i wyciszona, liczba ok. 2x większa i pogrubiona.
export function DashboardOrderTiles({ ordersToday, ordersThisWeek }: DashboardOrderTilesProps) {
  const tiles = [
    { label: t("admin.dashboard.ordersToday"), value: ordersToday },
    { label: t("admin.dashboard.ordersThisWeek"), value: ordersThisWeek },
  ]
  return (
    <div className="grid grid-cols-2 gap-4">
      {tiles.map((tile) => (
        <Card key={tile.label} className="gap-2">
          <CardContent className="flex flex-col gap-2">
            <CardDescription>{tile.label}</CardDescription>
            <p className="text-3xl font-bold leading-9 tabular-nums">{tile.value}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
