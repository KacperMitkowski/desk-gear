"use client"

import { useTranslations } from "next-intl"

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { ADMIN_PRODUCT_STATUSES } from "@/features/products/admin-product-filters"

import { useAdminProductsFilters } from "./admin-products-filters-state"

// Radix Select nie przyjmuje pustej wartości opcji, więc „Wszystkie kategorie” ma własny znacznik.
const ALL_CATEGORIES = "all"

// Filtry nad tabelą produktów (R3, R5, R6): stan żyje w adresie; zmianę zapisuje AdminProductsFiltersProvider przez
// `router.replace` bez `page` (powrót na stronę 1), a szukanie z opóźnieniem 300 ms. `categories` to kategorie-liście.
export function AdminProductsFilters({
  categories,
}: {
  categories: { id: string; name: string }[]
}) {
  const t = useTranslations()
  const { filters, search, changeSearch, changeFilters } = useAdminProductsFilters()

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
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="admin-products-category" className="text-sm text-muted-foreground">
          {t("admin.products.filters.category")}
        </Label>
        <Select
          value={filters.category ?? ALL_CATEGORIES}
          onValueChange={(value) =>
            changeFilters({ category: value === ALL_CATEGORIES ? undefined : value })
          }
        >
          <SelectTrigger id="admin-products-category" className="w-[220px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_CATEGORIES}>
              {t("admin.products.filters.allCategories")}
            </SelectItem>
            {categories.map((category) => (
              <SelectItem key={category.id} value={category.id}>
                {category.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="admin-products-status" className="text-sm text-muted-foreground">
          {t("admin.products.filters.status")}
        </Label>
        <Select
          value={filters.status}
          onValueChange={(value) =>
            changeFilters({ status: ADMIN_PRODUCT_STATUSES.find((status) => status === value) })
          }
        >
          <SelectTrigger id="admin-products-status" className="w-[180px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {ADMIN_PRODUCT_STATUSES.map((status) => (
              <SelectItem key={status} value={status}>
                {t(`admin.products.filters.statuses.${status}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  )
}
