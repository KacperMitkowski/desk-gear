"use client"

import { Package } from "lucide-react"
import { useTranslations } from "next-intl"

import { Button } from "@/components/ui/button"

import { useAdminOrdersFilters } from "./admin-orders-filters-state"

// Stan pusty listy zamówień admina: bez żadnego zamówienia i bez filtra (R12) albo, przy ustawionym filtrze,
// bez pasujących zamówień, z przyciskiem czyszczącym filtry (R13). Bez filtra nie ma przycisku: w panelu
// nie ma dokąd odesłać.
export function AdminOrdersEmptyState({ filtered }: { filtered: boolean }) {
  const t = useTranslations()
  // To samo czyszczenie co w filtrach: odwołuje też oczekujące szukanie.
  const { clear } = useAdminOrdersFilters()

  return (
    <div className="flex min-h-[320px] flex-col items-center justify-center rounded-xl border border-dashed bg-muted/30 px-6 py-16 text-center">
      <div
        className="flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary"
        aria-hidden="true"
      >
        <Package className="size-6" />
      </div>
      <h2 className="mt-5 text-lg font-semibold text-foreground">
        {filtered ? t("admin.orders.empty.filteredTitle") : t("admin.orders.empty.title")}
      </h2>
      {filtered && (
        <Button type="button" variant="outline" className="mt-6" onClick={clear}>
          {t("admin.orders.filters.clear")}
        </Button>
      )}
    </div>
  )
}
