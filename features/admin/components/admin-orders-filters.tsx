"use client"

import { useRouter } from "next/navigation"
import { useEffect, useRef, useState } from "react"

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

// Opóźnienie szukania (R8): do adresu trafia tekst 300 ms po ostatnim znaku.
const SEARCH_DEBOUNCE_MS = 300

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
// adresem bez `page` (powrót na stronę 1). Szukanie (R8) pokazuje wpisany tekst od razu, a do adresu zapisuje go
// z opóźnieniem; wartość z adresu (np. po „Wyczyść filtry”) nadpisuje pole, gdy się zmieni.
export function AdminOrdersFilters({ filters }: { filters: Omit<AdminOrderFilters, "page"> }) {
  const router = useRouter()
  const [search, setSearch] = useState(filters.q ?? "")
  const [syncedQ, setSyncedQ] = useState(filters.q)
  if (syncedQ !== filters.q) {
    setSyncedQ(filters.q)
    // Adres niesie tekst przycięty: nie nadpisujemy pola, gdy różni się od niego tylko spacjami przy końcach.
    if ((filters.q ?? "") !== search.trim()) setSearch(filters.q ?? "")
  }

  // Termin zapisu szukania odczytuje najnowsze filtry, żeby status lub data zmienione w międzyczasie nie zginęły.
  const latestFilters = useRef(filters)
  useEffect(() => {
    latestFilters.current = filters
  })
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current)
    },
    [],
  )

  function handleSearchChange(value: string) {
    setSearch(value)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      router.replace(
        buildAdminOrdersQuery({ ...latestFilters.current, q: value.trim() || undefined }),
        {
          scroll: false,
        },
      )
    }, SEARCH_DEBOUNCE_MS)
  }

  function handleStatusChange(value: string) {
    const status = ADMIN_ORDER_STATUSES.find((s) => s === value)
    router.replace(buildAdminOrdersQuery({ ...filters, status }), { scroll: false })
  }

  function handleDateChange(key: "from" | "to", value: string | undefined) {
    router.replace(buildAdminOrdersQuery({ ...filters, [key]: value }), { scroll: false })
  }

  function handleClear() {
    if (timer.current) clearTimeout(timer.current)
    setSearch("")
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
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="admin-orders-search" className="text-sm text-muted-foreground">
          {t("admin.orders.filters.search")}
        </Label>
        <Input
          id="admin-orders-search"
          type="search"
          value={search}
          className="w-[280px]"
          onChange={(event) => handleSearchChange(event.target.value)}
        />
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
