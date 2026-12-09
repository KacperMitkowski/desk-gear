import { act, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const router = vi.hoisted(() => ({ replace: vi.fn() }))
vi.mock("next/navigation", () => ({ useRouter: () => router }))

import type { AdminProductFilters } from "@/features/products/admin-product-filters"

import { AdminProductsFilters } from "./admin-products-filters"
import { AdminProductsFiltersProvider } from "./admin-products-filters-state"

type Filters = Omit<AdminProductFilters, "page">

const CATEGORY = "0a1b2c3d-0000-4000-8000-000000000001"
const DEFAULTS: Filters = { status: "all", sort: "created-desc" }

// Filtry z adresu przychodzą z serwera przez provider; rerender z nowymi filtrami to odpowiedź po nawigacji.
function page(filters: Filters) {
  return (
    <AdminProductsFiltersProvider filters={filters}>
      <AdminProductsFilters />
    </AdminProductsFiltersProvider>
  )
}
function renderFilters(filters: Filters = DEFAULTS) {
  const result = render(page(filters))
  return { rerender: (next: Filters) => result.rerender(page(next)) }
}

const search = () => screen.getByRole("searchbox", { name: "Szukaj po nazwie, slugu lub SKU" })

describe("AdminProductsFilters: szukanie", () => {
  beforeEach(() => {
    router.replace.mockReset()
    vi.useFakeTimers()
  })
  afterEach(() => vi.useRealTimers())

  it("zapisuje przycięty tekst w adresie 300 ms po ostatnim znaku, a nie wcześniej", () => {
    renderFilters()

    fireEvent.change(search(), { target: { value: "  mysz  " } })
    act(() => vi.advanceTimersByTime(299))
    expect(router.replace).not.toHaveBeenCalled()

    act(() => vi.advanceTimersByTime(1))
    expect(router.replace).toHaveBeenCalledExactlyOnceWith("/admin/products?q=mysz", {
      scroll: false,
    })
  })

  it("kolejny znak przesuwa termin: do adresu trafia tylko ostateczny tekst", () => {
    renderFilters()

    fireEvent.change(search(), { target: { value: "my" } })
    act(() => vi.advanceTimersByTime(200))
    fireEvent.change(search(), { target: { value: "mysz" } })
    act(() => vi.advanceTimersByTime(299))
    expect(router.replace).not.toHaveBeenCalled()

    act(() => vi.advanceTimersByTime(1))
    expect(router.replace).toHaveBeenCalledExactlyOnceWith("/admin/products?q=mysz", {
      scroll: false,
    })
  })

  it("zachowuje kategorię, status i sortowanie, a nie niesie strony", () => {
    renderFilters({ category: CATEGORY, status: "active", sort: "stock-desc" })

    fireEvent.change(search(), { target: { value: "mysz" } })
    act(() => vi.advanceTimersByTime(300))

    expect(router.replace).toHaveBeenLastCalledWith(
      `/admin/products?q=mysz&category=${CATEGORY}&status=active&sort=stock-desc`,
      { scroll: false },
    )
  })

  it("pokazuje wartość z adresu, a skasowanie tekstu usuwa q z adresu", () => {
    renderFilters({ ...DEFAULTS, q: "klawiatura" })

    expect(search()).toHaveValue("klawiatura")
    fireEvent.change(search(), { target: { value: "" } })
    act(() => vi.advanceTimersByTime(300))

    expect(router.replace).toHaveBeenLastCalledWith("/admin/products", { scroll: false })
  })

  it("odpowiedź na wcześniejsze szukanie nie nadpisuje nowszego tekstu", () => {
    const { rerender } = renderFilters()

    fireEvent.change(search(), { target: { value: "mysz" } })
    act(() => vi.advanceTimersByTime(300))
    fireEvent.change(search(), { target: { value: "myszka" } })
    rerender({ ...DEFAULTS, q: "mysz" })

    expect(search()).toHaveValue("myszka")
    act(() => vi.advanceTimersByTime(300))
    expect(router.replace).toHaveBeenLastCalledWith("/admin/products?q=myszka", { scroll: false })
  })

  it("nawigacja z zewnątrz (np. wstecz) ustawia pole na tekst z adresu", () => {
    const { rerender } = renderFilters({ ...DEFAULTS, q: "myszka" })

    rerender({ ...DEFAULTS, q: "klawiatura" })
    expect(search()).toHaveValue("klawiatura")

    rerender(DEFAULTS)
    expect(search()).toHaveValue("")
  })
})
