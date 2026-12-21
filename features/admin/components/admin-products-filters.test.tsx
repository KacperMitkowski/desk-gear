import { act, fireEvent, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { NextIntlClientProvider, type AbstractIntlMessages } from "next-intl"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const router = vi.hoisted(() => ({ replace: vi.fn() }))
vi.mock("next/navigation", () => ({ useRouter: () => router }))

import type { AdminProductFilters } from "@/features/products/admin-product-filters"
import { messages } from "@/i18n/messages"

import { AdminProductsFilters } from "./admin-products-filters"
import { AdminProductsFiltersProvider } from "./admin-products-filters-state"

type Filters = Omit<AdminProductFilters, "page">

const CATEGORY = "0a1b2c3d-0000-4000-8000-000000000001"
const CATEGORY_2 = "0a1b2c3d-0000-4000-8000-000000000002"
const CATEGORIES = [
  { id: CATEGORY, name: "Klawiatury" },
  { id: CATEGORY_2, name: "Myszki" },
]
const DEFAULTS: Filters = { status: "all", sort: "created-desc" }

// Filtry z adresu przychodzą z serwera przez provider; rerender z nowymi filtrami to odpowiedź po nawigacji.
function page(filters: Filters) {
  return (
    <NextIntlClientProvider locale="pl" messages={messages as unknown as AbstractIntlMessages}>
      <AdminProductsFiltersProvider filters={filters}>
        <AdminProductsFilters categories={CATEGORIES} />
      </AdminProductsFiltersProvider>
    </NextIntlClientProvider>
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

  it("nawigacja z zewnątrz w trakcie opóźnienia (np. klik w nagłówek sortowania) odwołuje oczekujące szukanie", () => {
    const { rerender } = renderFilters({ ...DEFAULTS, q: "stare" })

    fireEvent.change(search(), { target: { value: "nowe" } })
    act(() => vi.advanceTimersByTime(100))
    rerender({ ...DEFAULTS, q: "stare", sort: "name-asc" })
    act(() => vi.advanceTimersByTime(300))

    expect(search()).toHaveValue("stare")
    expect(router.replace).not.toHaveBeenCalled()
  })
})

describe("AdminProductsFilters: kategoria i status", () => {
  beforeEach(() => router.replace.mockReset())

  const categorySelect = () => screen.getByRole("combobox", { name: "Kategoria" })
  const statusSelect = () => screen.getByRole("combobox", { name: "Status" })

  it("wybór kategorii zapisuje jej id w adresie, zachowuje szukanie, status i sortowanie, a nie niesie strony", async () => {
    const user = userEvent.setup()
    renderFilters({ q: "mysz", status: "active", sort: "stock-desc" })

    await user.click(categorySelect())
    await user.click(screen.getByRole("option", { name: "Klawiatury" }))

    expect(router.replace).toHaveBeenLastCalledWith(
      `/admin/products?q=mysz&category=${CATEGORY}&status=active&sort=stock-desc`,
      { scroll: false },
    )
  })

  it("wybór statusu zapisuje go w adresie i zachowuje szukanie, kategorię i sortowanie", async () => {
    const user = userEvent.setup()
    renderFilters({ q: "mysz", category: CATEGORY, status: "all", sort: "name-asc" })

    await user.click(statusSelect())
    await user.click(screen.getByRole("option", { name: "Wyłączone" }))

    expect(router.replace).toHaveBeenLastCalledWith(
      `/admin/products?q=mysz&category=${CATEGORY}&status=deactivated&sort=name-asc`,
      { scroll: false },
    )
  })

  it("„Wszystkie kategorie” i „Wszystkie” usuwają kategorię i status z adresu", async () => {
    const user = userEvent.setup()
    renderFilters({ category: CATEGORY, status: "active", sort: "created-desc" })

    expect(categorySelect()).toHaveTextContent("Klawiatury")
    expect(statusSelect()).toHaveTextContent("Aktywne")
    await user.click(categorySelect())
    await user.click(screen.getByRole("option", { name: "Wszystkie kategorie" }))
    expect(router.replace).toHaveBeenLastCalledWith("/admin/products?status=active", {
      scroll: false,
    })

    await user.click(statusSelect())
    await user.click(screen.getByRole("option", { name: "Wszystkie" }))
    expect(router.replace).toHaveBeenLastCalledWith("/admin/products", { scroll: false })
  })

  it("dwie zmiany przed odpowiedzią serwera obie trafiają do adresu", async () => {
    const user = userEvent.setup()
    renderFilters()

    await user.click(categorySelect())
    await user.click(screen.getByRole("option", { name: "Myszki" }))
    await user.click(statusSelect())
    await user.click(screen.getByRole("option", { name: "Aktywne" }))

    expect(router.replace).toHaveBeenLastCalledWith(
      `/admin/products?category=${CATEGORY_2}&status=active`,
      { scroll: false },
    )
  })
})
