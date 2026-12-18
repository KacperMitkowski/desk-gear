import { act, fireEvent, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const router = vi.hoisted(() => ({ replace: vi.fn() }))
vi.mock("next/navigation", () => ({ useRouter: () => router }))

import { renderWithIntl } from "@/tests/intl"

import { AdminProductsEmptyState } from "./admin-products-empty-state"
import { AdminProductsFilters } from "./admin-products-filters"
import { AdminProductsFiltersProvider } from "./admin-products-filters-state"

describe("AdminProductsEmptyState", () => {
  beforeEach(() => router.replace.mockReset())
  afterEach(() => vi.useRealTimers())

  it("bez filtra pokazuje „Brak produktów” i żadnego przycisku", () => {
    renderWithIntl(
      <AdminProductsFiltersProvider filters={{ status: "all", sort: "created-desc" }}>
        <AdminProductsEmptyState filtered={false} />
      </AdminProductsFiltersProvider>,
    )

    expect(screen.getByRole("heading", { name: "Brak produktów" })).toBeInTheDocument()
    expect(screen.queryByRole("button")).not.toBeInTheDocument()
  })

  it("z filtrem pokazuje „Brak produktów pasujących do filtrów” i „Wyczyść filtry”, które czyści szukanie, kategorię i status, a zostawia sortowanie", async () => {
    const user = userEvent.setup()
    renderWithIntl(
      <AdminProductsFiltersProvider
        filters={{
          q: "mysz",
          category: "0a1b2c3d-0000-4000-8000-000000000001",
          status: "active",
          sort: "name-asc",
        }}
      >
        <AdminProductsEmptyState filtered />
      </AdminProductsFiltersProvider>,
    )

    expect(
      screen.getByRole("heading", { name: "Brak produktów pasujących do filtrów" }),
    ).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Wyczyść filtry" }))

    expect(router.replace).toHaveBeenCalledExactlyOnceWith("/admin/products?sort=name-asc", {
      scroll: false,
    })
  })

  it("„Wyczyść filtry” odwołuje oczekujące szukanie i czyści pole", () => {
    vi.useFakeTimers()
    renderWithIntl(
      <AdminProductsFiltersProvider filters={{ status: "all", sort: "created-desc" }}>
        <AdminProductsFilters categories={[]} />
        <AdminProductsEmptyState filtered />
      </AdminProductsFiltersProvider>,
    )
    const search = screen.getByRole("searchbox", { name: "Szukaj po nazwie, slugu lub SKU" })

    fireEvent.change(search, { target: { value: "mysz" } })
    fireEvent.click(screen.getByRole("button", { name: "Wyczyść filtry" }))
    act(() => vi.advanceTimersByTime(300))

    expect(router.replace).toHaveBeenCalledExactlyOnceWith("/admin/products", { scroll: false })
    expect(search).toHaveValue("")
  })
})
