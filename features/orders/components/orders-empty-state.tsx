import { Package } from "lucide-react"
import { useTranslations } from "next-intl"
import Link from "next/link"

import { Button } from "@/components/ui/button"
import { ROUTES } from "@/lib/routes"

// Stan pusty historii zamówień (R13, D10): wzorowany na pustym stanie listy produktów, z ikoną Package
// jak pozycja „Zamówienia" w menu użytkownika.
export function OrdersEmptyState() {
  const t = useTranslations()
  return (
    <div className="flex min-h-[420px] flex-col items-center justify-center rounded-xl border border-dashed bg-muted/30 px-6 py-16 text-center">
      <div
        className="flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary"
        aria-hidden="true"
      >
        <Package className="size-6" />
      </div>
      <h2 className="mt-5 text-lg font-semibold text-foreground">{t("orders.empty.title")}</h2>
      <p className="mt-2 max-w-sm text-sm text-muted-foreground">{t("orders.empty.description")}</p>
      <Button asChild className="mt-6">
        <Link href={ROUTES.PRODUCTS}>{t("orders.empty.action")}</Link>
      </Button>
    </div>
  )
}
