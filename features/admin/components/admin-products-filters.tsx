"use client"

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { t } from "@/i18n/translate"

import { useAdminProductsFilters } from "./admin-products-filters-state"

// Filtry nad tabelą produktów (R6): stan żyje w adresie; szukanie zapisuje AdminProductsFiltersProvider przez
// `router.replace` z opóźnieniem 300 ms i bez `page` (powrót na stronę 1).
export function AdminProductsFilters() {
  const { search, changeSearch } = useAdminProductsFilters()

  return (
    <div
      role="group"
      aria-label={t("admin.products.filters.label")}
      className="flex flex-wrap items-end gap-4"
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="admin-products-search" className="text-sm text-muted-foreground">
          {t("admin.products.filters.search")}
        </Label>
        <Input
          id="admin-products-search"
          type="search"
          value={search}
          className="w-[320px]"
          onChange={(event) => changeSearch(event.target.value)}
        />
      </div>
    </div>
  )
}
