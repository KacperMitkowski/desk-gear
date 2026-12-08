"use client"

import { useRouter } from "next/navigation"

import { Button } from "@/components/ui/button"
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

// Filtry nad tabelą zamówień (R6, R9-R11): stan żyje w adresie, więc zmiana filtra to `router.replace` z nowym
// adresem bez `page` (powrót na stronę 1). Dojdą tu kolejne filtry (daty, szukanie).
export function AdminOrdersFilters({ filters }: { filters: Omit<AdminOrderFilters, "page"> }) {
  const router = useRouter()

  function handleStatusChange(value: string) {
    const status = ADMIN_ORDER_STATUSES.find((s) => s === value)
    router.replace(buildAdminOrdersQuery({ ...filters, status }), { scroll: false })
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
      {hasAdminOrderFilters(filters) && (
        <Button type="button" variant="outline" onClick={handleClear}>
          {t("admin.orders.filters.clear")}
        </Button>
      )}
    </div>
  )
}
