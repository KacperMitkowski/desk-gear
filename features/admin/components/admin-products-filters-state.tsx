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
  search: string
  changeSearch: (value: string) => void
}

const AdminProductsFiltersContext = createContext<AdminProductsFiltersState | null>(null)

// Stan szukania listy produktów admina. Zapis do adresu scala wpisany tekst z filtrami z adresu (kategoria, status,
// sortowanie) i pomija stronę, więc zmiana szukania wraca na stronę 1. Adres z serwera nadpisuje pole tylko przy
// nawigacji z zewnątrz (np. wstecz), a nie w odpowiedzi na własną zmianę.
export function AdminProductsFiltersProvider({
  filters,
  children,
}: {
  filters: Filters
  children: ReactNode
}) {
  const router = useRouter()
  const incoming = buildAdminProductsQuery(filters)
  const [search, setSearch] = useState(filters.q ?? "")
  const [pending, setPending] = useState<string[]>([])
  const [syncedQuery, setSyncedQuery] = useState(incoming)
  if (syncedQuery !== incoming) {
    setSyncedQuery(incoming)
    const index = pending.indexOf(incoming)
    if (index >= 0) {
      // Odpowiedź na własną zmianę: nowszy wpisany tekst zostaje.
      setPending(pending.slice(index + 1))
    } else {
      setPending([])
      setSearch(filters.q ?? "")
    }
  }

  // Termin zapisu czyta najnowsze filtry z adresu, żeby nie zgubić zmian, które przyszły w międzyczasie.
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

  const state: AdminProductsFiltersState = {
    search,
    changeSearch(value) {
      setSearch(value)
      if (timer.current) clearTimeout(timer.current)
      timer.current = setTimeout(() => {
        timer.current = null
        const query = buildAdminProductsQuery({
          ...latestFilters.current,
          q: value.trim() || undefined,
        })
        setPending((queries) => [...queries, query])
        router.replace(query, { scroll: false })
      }, SEARCH_DEBOUNCE_MS)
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
