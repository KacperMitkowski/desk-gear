"use client"

import { useTranslations } from "next-intl"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { ADMIN_ORDER_STATUSES, hasAdminOrderFilters } from "@/features/orders/admin-order-filters"

import { useAdminOrdersFilters } from "./admin-orders-filters-state"

// Radix Select nie przyjmuje pustej wartości opcji, więc „Wszystkie statusy” ma własny znacznik.
const ALL = "all"

// Natywne pole daty (R7, D3), sterowane filtrami docelowymi, więc wybór widać od razu.
function DateFilter({
  id,
  label,
  value,
  onChange,
}: {
  id: string
  label: string
  value: string | undefined
  onChange: (value: string | undefined) => void
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id} className="text-sm text-muted-foreground">
        {label}
      </Label>
      <Input
        id={id}
        type="date"
        value={value ?? ""}
        className="w-[170px]"
        onChange={(event) => onChange(event.target.value || undefined)}
      />
    </div>
  )
}

// Filtry nad tabelą zamówień (R6-R11): stan żyje w adresie; zmianę zapisuje AdminOrdersFiltersProvider przez
// `router.replace` bez `page` (powrót na stronę 1), a szukanie z opóźnieniem 300 ms.
export function AdminOrdersFilters() {
  const t = useTranslations()
  const { filters, search, changeSearch, changeFilters, clear } = useAdminOrdersFilters()

  return (
    <div
      role="group"
      aria-label={t("admin.orders.filters.label")}
      className="flex flex-wrap items-end gap-4"
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="admin-orders-status" className="text-sm text-muted-foreground">
          {t("admin.orders.filters.status")}
        </Label>
        <Select
          value={filters.status ?? ALL}
          onValueChange={(value) =>
            changeFilters({ status: ADMIN_ORDER_STATUSES.find((status) => status === value) })
          }
        >
          <SelectTrigger id="admin-orders-status" className="w-[220px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>{t("admin.orders.filters.allStatuses")}</SelectItem>
            {ADMIN_ORDER_STATUSES.map((status) => (
              <SelectItem key={status} value={status}>
                {t(`orders.statuses.${status}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="admin-orders-search" className="text-sm text-muted-foreground">
          {t("admin.orders.filters.search")}
        </Label>
        <Input
          id="admin-orders-search"
          type="search"
          value={search}
          className="w-[280px]"
          onChange={(event) => changeSearch(event.target.value)}
        />
      </div>
      <DateFilter
        id="admin-orders-from"
        label={t("admin.orders.filters.from")}
        value={filters.from}
        onChange={(from) => changeFilters({ from })}
      />
      <DateFilter
        id="admin-orders-to"
        label={t("admin.orders.filters.to")}
        value={filters.to}
        onChange={(to) => changeFilters({ to })}
      />
      {hasAdminOrderFilters(filters) && (
        <Button type="button" variant="outline" onClick={clear}>
          {t("admin.orders.filters.clear")}
        </Button>
      )}
    </div>
  )
}
