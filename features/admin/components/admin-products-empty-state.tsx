"use client"

import { Package } from "lucide-react"
import { useTranslations } from "next-intl"

import { Button } from "@/components/ui/button"

import { useAdminProductsFilters } from "./admin-products-filters-state"

// Stan pusty listy produktów admina: bez żadnego produktu i bez filtra (R10) albo, przy ustawionym szukaniu lub filtrze,
// bez pasujących produktów, z przyciskiem czyszczącym szukanie i filtry (R10). Bez filtra nie ma przycisku: do czyszczenia
// nie ma czego.
export function AdminProductsEmptyState({ filtered }: { filtered: boolean }) {
  const t = useTranslations()
  // To samo czyszczenie co w stanie filtrów: odwołuje też oczekujące szukanie.
  const { clear } = useAdminProductsFilters()

  return (
    <div className="flex min-h-[320px] flex-col items-center justify-center rounded-xl border border-dashed bg-muted/30 px-6 py-16 text-center">
      <div
        className="flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary"
        aria-hidden="true"
      >
        <Package className="size-6" />
      </div>
      <h2 className="mt-5 text-lg font-semibold text-foreground">
        {filtered ? t("admin.products.empty.filteredTitle") : t("admin.products.empty.title")}
      </h2>
      {filtered && (
        <Button type="button" variant="outline" className="mt-6" onClick={clear}>
          {t("admin.products.filters.clear")}
        </Button>
      )}
    </div>
  )
}
