import { act, fireEvent, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { NextIntlClientProvider, type AbstractIntlMessages } from "next-intl"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const router = vi.hoisted(() => ({ replace: vi.fn() }))
vi.mock("next/navigation", () => ({ useRouter: () => router }))

import type { AdminOrderFilters } from "@/features/orders/admin-order-filters"
import { messages } from "@/i18n/messages"

import { AdminOrdersEmptyState } from "./admin-orders-empty-state"
import { AdminOrdersFilters } from "./admin-orders-filters"
import { AdminOrdersFiltersProvider } from "./admin-orders-filters-state"

type Filters = Omit<AdminOrderFilters, "page">

// Filtry z adresu przychodzą z serwera przez provider; rerender z nowymi filtrami to odpowiedź po nawigacji.
function page(filters: Filters) {
  return (
    <NextIntlClientProvider locale="pl" messages={messages as unknown as AbstractIntlMessages}>
      <AdminOrdersFiltersProvider filters={filters}>
        <AdminOrdersFilters />
        <AdminOrdersEmptyState filtered />
      </AdminOrdersFiltersProvider>
    </NextIntlClientProvider>
  )
}
function renderFilters(filters: Filters) {
  const result = render(page(filters))
  return { rerender: (next: Filters) => result.rerender(page(next)) }
}

const filterGroup = () => within(screen.getByRole("group", { name: "Filtry zamówień" }))
const statusSelect = () => screen.getByRole("combobox", { name: "Status" })

describe("AdminOrdersFilters", () => {
  beforeEach(() => router.replace.mockReset())

  it("oferuje „Wszystkie statusy” i 6 statusów z polskimi nazwami", async () => {
    const user = userEvent.setup()
    renderFilters({})

    expect(statusSelect()).toHaveTextContent("Wszystkie statusy")
    await user.click(statusSelect())

    const labels = screen.getAllByRole("option").map((option) => option.textContent)
    expect(labels).toEqual([
      "Wszystkie statusy",
      "Oczekuje na płatność",
      "Opłacone",
      "W realizacji",
      "Wysłane",
      "Dostarczone",
      "Anulowane",
    ])
  })

  it("wybór statusu zapisuje go w adresie przez router.replace", async () => {
    const user = userEvent.setup()
    renderFilters({})

    await user.click(statusSelect())
    await user.click(screen.getByRole("option", { name: "Wysłane" }))

    expect(router.replace).toHaveBeenLastCalledWith("/admin/orders?status=SHIPPED", {
      scroll: false,
    })
  })

  it("wybór „Wszystkie statusy” usuwa status z adresu i wraca na pierwszą stronę", async () => {
    const user = userEvent.setup()
    renderFilters({ status: "PAID" })

    expect(statusSelect()).toHaveTextContent("Opłacone")
    await user.click(statusSelect())
    await user.click(screen.getByRole("option", { name: "Wszystkie statusy" }))

    expect(router.replace).toHaveBeenLastCalledWith("/admin/orders", { scroll: false })
  })

  it("„Wyczyść filtry” jest tylko przy ustawionym filtrze i czyści adres", async () => {
    const user = userEvent.setup()
    const { rerender } = renderFilters({})

    expect(filterGroup().queryByRole("button", { name: "Wyczyść filtry" })).not.toBeInTheDocument()

    rerender({ status: "CANCELLED" })
    await user.click(filterGroup().getByRole("button", { name: "Wyczyść filtry" }))

    expect(router.replace).toHaveBeenLastCalledWith("/admin/orders", { scroll: false })
  })

  it("zmiana daty zapisuje ją w adresie obok pozostałych filtrów i nie niesie strony", () => {
    renderFilters({ status: "PAID", from: "2026-03-01" })

    fireEvent.change(screen.getByLabelText("Do"), { target: { value: "2026-03-15" } })

    expect(router.replace).toHaveBeenLastCalledWith(
      "/admin/orders?status=PAID&from=2026-03-01&to=2026-03-15",
      { scroll: false },
    )
  })

  it("wyczyszczenie pola daty usuwa ją z adresu", () => {
    renderFilters({ from: "2026-03-01", to: "2026-03-15" })

    fireEvent.change(screen.getByLabelText("Od"), { target: { value: "" } })

    expect(router.replace).toHaveBeenLastCalledWith("/admin/orders?to=2026-03-15", {
      scroll: false,
    })
  })

  it("szybka zmiana „Od”, a potem „Do” przed końcem nawigacji zachowuje obie daty", () => {
    renderFilters({})

    fireEvent.change(screen.getByLabelText("Od"), { target: { value: "2026-03-01" } })
    fireEvent.change(screen.getByLabelText("Do"), { target: { value: "2026-03-15" } })

    expect(router.replace).toHaveBeenLastCalledWith("/admin/orders?from=2026-03-01&to=2026-03-15", {
      scroll: false,
    })
    expect(screen.getByLabelText("Od")).toHaveValue("2026-03-01")
  })

  it("„Wyczyść filtry” pojawia się, gdy ustawiona jest tylko data, i czyści też daty", async () => {
    const user = userEvent.setup()
    renderFilters({ to: "2026-03-15" })

    await user.click(filterGroup().getByRole("button", { name: "Wyczyść filtry" }))

    expect(router.replace).toHaveBeenLastCalledWith("/admin/orders", { scroll: false })
  })
})

describe("AdminOrdersFilters: szukanie", () => {
  const search = () => screen.getByRole("searchbox", { name: "Szukaj po numerze lub e-mailu" })

  beforeEach(() => {
    router.replace.mockReset()
    vi.useFakeTimers()
  })
  afterEach(() => vi.useRealTimers())

  it("zapisuje q w adresie 300 ms po ostatnim znaku, a nie wcześniej", () => {
    renderFilters({})

    fireEvent.change(search(), { target: { value: "jan" } })
    act(() => vi.advanceTimersByTime(299))
    expect(router.replace).not.toHaveBeenCalled()

    act(() => vi.advanceTimersByTime(1))
    expect(router.replace).toHaveBeenCalledExactlyOnceWith("/admin/orders?q=jan", {
      scroll: false,
    })
  })

  it("kolejny znak przesuwa termin: do adresu trafia tylko ostateczny tekst", () => {
    renderFilters({})

    fireEvent.change(search(), { target: { value: "DG" } })
    act(() => vi.advanceTimersByTime(200))
    fireEvent.change(search(), { target: { value: "DG-2026" } })
    act(() => vi.advanceTimersByTime(299))
    expect(router.replace).not.toHaveBeenCalled()

    act(() => vi.advanceTimersByTime(1))
    expect(router.replace).toHaveBeenCalledExactlyOnceWith("/admin/orders?q=DG-2026", {
      scroll: false,
    })
  })

  it("niesie pozostałe filtry i nie niesie strony", () => {
    renderFilters({ status: "PAID", from: "2026-03-01" })

    fireEvent.change(search(), { target: { value: "jan" } })
    act(() => vi.advanceTimersByTime(300))

    expect(router.replace).toHaveBeenLastCalledWith(
      "/admin/orders?status=PAID&from=2026-03-01&q=jan",
      { scroll: false },
    )
  })

  it("pokazuje wartość z adresu, a skasowanie tekstu usuwa q z adresu", () => {
    renderFilters({ q: "anna" })

    expect(search()).toHaveValue("anna")
    fireEvent.change(search(), { target: { value: "" } })
    act(() => vi.advanceTimersByTime(300))

    expect(router.replace).toHaveBeenLastCalledWith("/admin/orders", { scroll: false })
  })

  it("„Wyczyść filtry” pojawia się, gdy ustawione jest tylko szukanie, i czyści pole oraz adres", () => {
    const { rerender } = renderFilters({ q: "anna" })

    fireEvent.click(filterGroup().getByRole("button", { name: "Wyczyść filtry" }))
    expect(router.replace).toHaveBeenLastCalledWith("/admin/orders", { scroll: false })

    rerender({})
    expect(search()).toHaveValue("")
    expect(filterGroup().queryByRole("button", { name: "Wyczyść filtry" })).not.toBeInTheDocument()
  })

  it("„Wyczyść filtry” odwołuje oczekujące szukanie", () => {
    renderFilters({ status: "PAID" })

    fireEvent.change(search(), { target: { value: "jan" } })
    fireEvent.click(filterGroup().getByRole("button", { name: "Wyczyść filtry" }))
    router.replace.mockClear()
    act(() => vi.advanceTimersByTime(500))

    expect(router.replace).not.toHaveBeenCalled()
  })

  it("„Wyczyść filtry” w stanie pustym odwołuje oczekujące szukanie", () => {
    renderFilters({ status: "PAID" })

    fireEvent.change(search(), { target: { value: "jan" } })
    const emptyState = screen.getByRole("heading", {
      name: "Brak zamówień pasujących do filtrów",
    }).parentElement!
    fireEvent.click(within(emptyState).getByRole("button", { name: "Wyczyść filtry" }))
    act(() => vi.advanceTimersByTime(500))

    expect(router.replace).toHaveBeenCalledExactlyOnceWith("/admin/orders", { scroll: false })
    expect(search()).toHaveValue("")
  })

  it("odpowiedź na wcześniejsze szukanie nie nadpisuje nowszego tekstu", () => {
    const { rerender } = renderFilters({})

    fireEvent.change(search(), { target: { value: "jan" } })
    act(() => vi.advanceTimersByTime(300))
    fireEvent.change(search(), { target: { value: "jana" } })
    rerender({ q: "jan" })

    expect(search()).toHaveValue("jana")
    act(() => vi.advanceTimersByTime(300))
    expect(router.replace).toHaveBeenLastCalledWith("/admin/orders?q=jana", { scroll: false })
  })

  it("nawigacja z zewnątrz (np. wstecz) ustawia pole na tekst z adresu", () => {
    const { rerender } = renderFilters({ q: "jana" })

    rerender({ q: "anna" })

    expect(search()).toHaveValue("anna")
  })
})
