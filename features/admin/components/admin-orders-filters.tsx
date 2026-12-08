"use client"

import { useRouter } from "next/navigation"
import { useState } from "react"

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
import {
  ADMIN_ORDER_STATUSES,
  buildAdminOrdersQuery,
  hasAdminOrderFilters,
  type AdminOrderFilters,
} from "@/features/orders/admin-order-filters"
import { t } from "@/i18n/translate"

// Radix Select nie przyjmuje pustej wartości opcji, więc „Wszystkie statusy” ma własny znacznik.
const ALL = "all"

// Natywne pole daty (R7, D3). Pokazuje to, co użytkownik wybrał, od razu, a nie dopiero po odświeżeniu adresu;
// wartość z adresu (np. po „Wyczyść filtry”) nadpisuje stan lokalny, gdy się zmieni.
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
  const [shown, setShown] = useState(value ?? "")
  const [synced, setSynced] = useState(value)
  if (synced !== value) {
    setSynced(value)
    setShown(value ?? "")
  }

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id} className="text-sm text-muted-foreground">
        {label}
      </Label>
      <Input
        id={id}
        type="date"
        value={shown}
        className="w-[170px]"
        onChange={(event) => {
          setShown(event.target.value)
          onChange(event.target.value || undefined)
        }}
      />
    </div>
  )
}

// Filtry nad tabelą zamówień (R6, R7, R9-R11): stan żyje w adresie, więc zmiana filtra to `router.replace` z nowym
// adresem bez `page` (powrót na stronę 1). Dojdzie tu szukanie.
export function AdminOrdersFilters({ filters }: { filters: Omit<AdminOrderFilters, "page"> }) {
  const router = useRouter()

  function handleStatusChange(value: string) {
    const status = ADMIN_ORDER_STATUSES.find((s) => s === value)
    router.replace(buildAdminOrdersQuery({ ...filters, status }), { scroll: false })
  }

  function handleDateChange(key: "from" | "to", value: string | undefined) {
    router.replace(buildAdminOrdersQuery({ ...filters, [key]: value }), { scroll: false })
  }

  function handleClear() {
    router.replace(buildAdminOrdersQuery({}), { scroll: false })
  }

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
        <Select value={filters.status ?? ALL} onValueChange={handleStatusChange}>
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
      <DateFilter
        id="admin-orders-from"
        label={t("admin.orders.filters.from")}
        value={filters.from}
        onChange={(value) => handleDateChange("from", value)}
      />
      <DateFilter
        id="admin-orders-to"
        label={t("admin.orders.filters.to")}
        value={filters.to}
        onChange={(value) => handleDateChange("to", value)}
      />
      {hasAdminOrderFilters(filters) && (
        <Button type="button" variant="outline" onClick={handleClear}>
          {t("admin.orders.filters.clear")}
        </Button>
      )}
    </div>
  )
}
