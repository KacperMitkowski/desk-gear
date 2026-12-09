"use client"

import { useRouter } from "next/navigation"
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react"

import {
  buildAdminProductsQuery,
  type AdminProductFilters,
} from "@/features/products/admin-product-filters"

// Opóźnienie szukania (R6): do adresu trafia tekst 300 ms po ostatnim znaku.
const SEARCH_DEBOUNCE_MS = 300

type Filters = Omit<AdminProductFilters, "page">

type AdminProductsFiltersState = {
  // Filtry, do których prowadzą ostatnie zmiany, także te, których nawigacja jeszcze trwa.
  filters: Filters
  search: string
  changeSearch: (value: string) => void
  changeFilters: (patch: Partial<Filters>) => void
  clear: () => void
}

const AdminProductsFiltersContext = createContext<AdminProductsFiltersState | null>(null)

// Wspólny stan szukania i filtrów listy produktów admina dla pola filtrów i stanu pustego: jedno czyszczenie odwołuje
// oczekujące szukanie. Każda zmiana (tekst, kategoria, status) scala się z filtrami docelowymi
// od razu, więc szybkie zmiany przed końcem nawigacji się nie gubią, a zapis do adresu pomija stronę, więc zmiana
// wraca na stronę 1. Adres z serwera nadpisuje stan tylko przy nawigacji z zewnątrz (np. wstecz), a nie w odpowiedzi
// na własną zmianę.
export function AdminProductsFiltersProvider({
  filters,
  children,
}: {
  filters: Filters
  children: ReactNode
}) {
  const router = useRouter()
  const incoming = buildAdminProductsQuery(filters)
  const [intended, setIntended] = useState(filters)
  const [search, setSearch] = useState(filters.q ?? "")
  const [pending, setPending] = useState<string[]>([])
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  function cancelPendingSearch() {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
  }

  const [syncedQuery, setSyncedQuery] = useState(incoming)
  const [externalSyncs, setExternalSyncs] = useState(0)
  if (syncedQuery !== incoming) {
    setSyncedQuery(incoming)
    const index = pending.indexOf(incoming)
    if (index >= 0) {
      // Odpowiedź na własną zmianę: nowsze zmiany (filtry, wpisany tekst) zostają.
      setPending(pending.slice(index + 1))
    } else {
      // Adres z zewnątrz (wstecz, nagłówek sortowania) wygrywa: oczekujące szukanie odwołuje efekt niżej, bo inaczej
      // nadpisałoby adres, a pole pokazywałoby inny tekst niż wyniki.
      setExternalSyncs((count) => count + 1)
      setPending([])
      setIntended(filters)
      setSearch(filters.q ?? "")
    }
  }
  useEffect(() => {
    if (externalSyncs === 0) return
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
  }, [externalSyncs])

  // Termin zapisu szukania odczytuje najnowsze filtry, żeby kategoria lub status zmienione w międzyczasie nie zginęły.
  const latestIntended = useRef(intended)
  useEffect(() => {
    latestIntended.current = intended
  })
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current)
    },
    [],
  )

  function navigate(next: Filters) {
    const query = buildAdminProductsQuery(next)
    latestIntended.current = next
    setIntended(next)
    setPending((queries) => [...queries, query])
    router.replace(query, { scroll: false })
  }

  const state: AdminProductsFiltersState = {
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
    // Czyści szukanie, kategorię i status; sortowanie nie jest filtrem i zostaje.
    clear() {
      cancelPendingSearch()
      setSearch("")
      navigate({ status: "all", sort: latestIntended.current.sort })
    },
  }

  return (
    <AdminProductsFiltersContext.Provider value={state}>
      {children}
    </AdminProductsFiltersContext.Provider>
  )
}

export function useAdminProductsFilters(): AdminProductsFiltersState {
  const state = useContext(AdminProductsFiltersContext)
  if (!state) throw new Error("useAdminProductsFilters wymaga AdminProductsFiltersProvider")
  return state
}
