"use client"

import { useRouter } from "next/navigation"
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react"

import {
  buildAdminOrdersQuery,
  type AdminOrderFilters,
} from "@/features/orders/admin-order-filters"

// Opóźnienie szukania (R8): do adresu trafia tekst 300 ms po ostatnim znaku.
const SEARCH_DEBOUNCE_MS = 300

type Filters = Omit<AdminOrderFilters, "page">

type AdminOrdersFiltersState = {
  // Filtry, do których prowadzą ostatnie zmiany, także te, których nawigacja jeszcze trwa.
  filters: Filters
  search: string
  changeSearch: (value: string) => void
  changeFilters: (patch: Partial<Filters>) => void
  clear: () => void
}

const AdminOrdersFiltersContext = createContext<AdminOrdersFiltersState | null>(null)

// Wspólny stan filtrów listy zamówień dla pola filtrów i stanu pustego: jedno czyszczenie odwołuje oczekujące szukanie.
// Każda zmiana scala się z filtrami docelowymi od razu, więc szybkie zmiany przed końcem nawigacji się nie gubią.
// Adres z serwera nadpisuje stan tylko przy nawigacji z zewnątrz (np. wstecz), a nie w odpowiedzi na własną zmianę.
export function AdminOrdersFiltersProvider({
  filters,
  children,
}: {
  filters: Filters
  children: ReactNode
}) {
  const router = useRouter()
  const incoming = buildAdminOrdersQuery(filters)
  const [intended, setIntended] = useState(filters)
  const [search, setSearch] = useState(filters.q ?? "")
  const [pending, setPending] = useState<string[]>([])
  const [syncedQuery, setSyncedQuery] = useState(incoming)
  if (syncedQuery !== incoming) {
    setSyncedQuery(incoming)
    const index = pending.indexOf(incoming)
    if (index >= 0) {
      // Odpowiedź na własną zmianę: nowsze zmiany (filtry, wpisany tekst) zostają.
      setPending(pending.slice(index + 1))
    } else {
      setPending([])
      setIntended(filters)
      setSearch(filters.q ?? "")
    }
  }

  // Termin zapisu szukania odczytuje najnowsze filtry, żeby status lub data zmienione w międzyczasie nie zginęły.
  const latestIntended = useRef(intended)
  useEffect(() => {
    latestIntended.current = intended
  })
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current)
    },
    [],
  )

  function navigate(next: Filters) {
    const query = buildAdminOrdersQuery(next)
    latestIntended.current = next
    setIntended(next)
    setPending((queries) => [...queries, query])
    router.replace(query, { scroll: false })
  }

  function cancelPendingSearch() {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
  }

  const state: AdminOrdersFiltersState = {
    filters: intended,
    search,
    changeSearch(value) {
      setSearch(value)
      cancelPendingSearch()
      timer.current = setTimeout(() => {
        timer.current = null
        navigate({ ...latestIntended.current, q: value.trim() || undefined })
      }, SEARCH_DEBOUNCE_MS)
    },
    changeFilters(patch) {
      navigate({ ...latestIntended.current, ...patch })
    },
    clear() {
      cancelPendingSearch()
      setSearch("")
      navigate({})
    },
  }

  return (
    <AdminOrdersFiltersContext.Provider value={state}>
      {children}
    </AdminOrdersFiltersContext.Provider>
  )
}

export function useAdminOrdersFilters(): AdminOrdersFiltersState {
  const state = useContext(AdminOrdersFiltersContext)
  if (!state) throw new Error("useAdminOrdersFilters wymaga AdminOrdersFiltersProvider")
  return state
}
