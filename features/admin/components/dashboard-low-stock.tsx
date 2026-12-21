import { Card, CardContent } from "@/components/ui/card"
import { createLocaleTranslator } from "@/i18n/translator"

const t = createLocaleTranslator("pl")

export type LowStockEntry = {
  id: string
  productName: string
  attributes: string
  stock: number
}

type DashboardLowStockProps = {
  count: number
  variants: LowStockEntry[]
}

// Sekcja „Niski stan magazynowy” (R8, R10, R11): nagłówek z liczbą wszystkich wariantów o niskim stanie,
// pod nim lista (nazwa produktu, pod nią atrybuty, po prawej stan; bez linku) albo komunikat, gdy brak wariantów.
export function DashboardLowStock({ count, variants }: DashboardLowStockProps) {
  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-balance text-lg font-semibold leading-7 tracking-tight">
          {t("admin.dashboard.lowStock")}
        </h2>
        <p className="text-sm text-muted-foreground tabular-nums">
          {t("admin.dashboard.lowStockCount", { count })}
        </p>
      </div>
      <Card>
        <CardContent>
          {variants.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("admin.dashboard.lowStockEmpty")}</p>
          ) : (
            <ul className="divide-y">
              {variants.map((variant) => (
                <li
                  key={variant.id}
                  className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0"
                >
                  <div className="flex min-w-0 flex-col gap-1">
                    <span className="text-sm font-medium">{variant.productName}</span>
                    <span className="text-sm text-muted-foreground">{variant.attributes}</span>
                  </div>
                  <span className="shrink-0 text-sm font-semibold tabular-nums">
                    {t("admin.dashboard.lowStockLevel", { count: variant.stock })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </section>
  )
}
