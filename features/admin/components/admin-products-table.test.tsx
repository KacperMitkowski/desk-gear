import { render, screen, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import type { AdminProductFilters } from "@/features/products/admin-product-filters"
import type { AdminProductListItem } from "@/features/products/repositories/product.repository"
import type { Money } from "@/lib/money/types"

import { AdminProductsTable } from "./admin-products-table"

// Format pl-PL oddziela kwotę od „zł” spacją niełamliwą.
const NBSP = String.fromCharCode(160)
const money = (value: string) => value as Money

const keyboard: AdminProductListItem = {
  id: "p1",
  name: "Klawiatura Alfa",
  category: "Klawiatury",
  brand: "Keychron",
  variantCount: 3,
  priceFrom: money("249.00"),
  priceTo: money("1299.50"),
  stock: 42,
  isActive: true,
  createdAt: new Date("2099-03-05T23:30:00Z"),
}
const mouse: AdminProductListItem = {
  id: "p2",
  name: "Mysz Beta",
  category: "Myszy",
  brand: null,
  variantCount: 1,
  priceFrom: money("99.00"),
  priceTo: money("99.00"),
  stock: 0,
  isActive: false,
  createdAt: new Date("2099-03-07T10:00:00Z"),
}

type TableFilters = Omit<AdminProductFilters, "page">
const defaultFilters: TableFilters = { status: "all", sort: "created-desc" }
const renderTable = (
  products: AdminProductListItem[],
  filters: Partial<TableFilters> = {},
  listHref = "/admin/products",
) =>
  render(
    <AdminProductsTable
      products={products}
      filters={{ ...defaultFilters, ...filters }}
      listHref={listHref}
    />,
  )

describe("AdminProductsTable", () => {
  it("pokazuje kolumny listy produktów jako nagłówki tabeli", () => {
    renderTable([keyboard])

    const headers = screen.getAllByRole("columnheader").map((header) => header.textContent)
    expect(headers).toEqual([
      "Nazwa",
      "Kategoria",
      "Marka",
      "Warianty",
      "Cena od-do",
      "Stan magazynowy",
      "Status",
      "Data utworzenia",
    ])
    expect(screen.getByRole("table", { name: "Lista produktów" })).toBeInTheDocument()
  })

  it("pokazuje produkt w wierszu: nazwę, kategorię, markę, liczbę wariantów, zakres cen, stan, status i datę utworzenia", () => {
    renderTable([keyboard])

    const row = screen.getByRole("row", { name: /Klawiatura Alfa/ })
    const cells = within(row).getAllByRole("cell")
    expect(within(row).getByRole("rowheader")).toHaveTextContent("Klawiatura Alfa")
    expect(cells.map((cell) => cell.textContent)).toEqual([
      "Klawiatury",
      "Keychron",
      "3",
      `249,00${NBSP}zł – 1299,50${NBSP}zł`,
      "42",
      "Aktywny",
      "06.03.2099",
    ])
  })

  it("nazwa produktu jest linkiem do edycji bez back, gdy lista nie ma filtra ani strony", () => {
    renderTable([keyboard, mouse])

    expect(screen.getByRole("link", { name: "Klawiatura Alfa" })).toHaveAttribute(
      "href",
      "/admin/products/p1",
    )
    expect(screen.getByRole("link", { name: "Mysz Beta" })).toHaveAttribute(
      "href",
      "/admin/products/p2",
    )
  })

  it("link nazwy produktu niesie adres bieżącej listy w parametrze back", () => {
    renderTable([keyboard], {}, "/admin/products?status=active&page=2")

    expect(screen.getByRole("link", { name: "Klawiatura Alfa" })).toHaveAttribute(
      "href",
      "/admin/products/p1?back=%2Fadmin%2Fproducts%3Fstatus%3Dactive%26page%3D2",
    )
  })

  it("pokazuje wyłączony produkt bez marki z pustą komórką marki i statusem „Wyłączony”", () => {
    renderTable([mouse])

    const row = screen.getByRole("row", { name: /Mysz Beta/ })
    const cells = within(row).getAllByRole("cell")
    expect(cells[1]).toBeEmptyDOMElement()
    expect(cells[5]).toHaveTextContent("Wyłączony")
  })

  it("pokazuje produkt bez wariantów z myślnikiem zamiast zakresu cen", () => {
    renderTable([{ ...mouse, variantCount: 0, priceFrom: null, priceTo: null }])

    const row = screen.getByRole("row", { name: /Mysz Beta/ })
    expect(within(row).getAllByRole("cell")[3]).toHaveTextContent("—")
  })

  it("nagłówki nazwy, stanu magazynowego i daty utworzenia są linkami do listy posortowanej rosnąco po tej kolumnie, gdy żadna z nich nie jest aktywna", () => {
    renderTable([keyboard], { sort: "created-desc" })

    expect(screen.getByRole("link", { name: "Nazwa" })).toHaveAttribute(
      "href",
      "/admin/products?sort=name-asc",
    )
    expect(screen.getByRole("link", { name: "Stan magazynowy" })).toHaveAttribute(
      "href",
      "/admin/products?sort=stock-asc",
    )
    expect(screen.getByRole("link", { name: "Data utworzenia" })).toHaveAttribute(
      "href",
      "/admin/products?sort=created-asc",
    )
    expect(screen.getAllByRole("link")).toHaveLength(4)
  })

  it("nagłówek aktywnej kolumny odwraca kierunek sortowania i oznacza go przez aria-sort", () => {
    const { unmount } = renderTable([keyboard], { sort: "name-asc" })
    expect(screen.getByRole("link", { name: "Nazwa" })).toHaveAttribute(
      "href",
      "/admin/products?sort=name-desc",
    )
    expect(screen.getByRole("columnheader", { name: "Nazwa" })).toHaveAttribute(
      "aria-sort",
      "ascending",
    )
    expect(screen.getByRole("columnheader", { name: "Stan magazynowy" })).not.toHaveAttribute(
      "aria-sort",
    )
    unmount()

    renderTable([keyboard], { sort: "stock-desc" })
    expect(screen.getByRole("link", { name: "Stan magazynowy" })).toHaveAttribute(
      "href",
      "/admin/products?sort=stock-asc",
    )
    expect(screen.getByRole("columnheader", { name: "Stan magazynowy" })).toHaveAttribute(
      "aria-sort",
      "descending",
    )
  })

  it("odwrócenie daty utworzenia do domyślnego sortowania (malejąco) nie dopisuje sortowania do adresu", () => {
    renderTable([keyboard], { sort: "created-asc" })

    expect(screen.getByRole("link", { name: "Data utworzenia" })).toHaveAttribute(
      "href",
      "/admin/products",
    )
  })

  it("linki sortowania zachowują szukanie, kategorię i status", () => {
    const category = "0b0f3c8e-3f5a-4f1e-9a55-0d6c7a1f2e10"
    renderTable([keyboard], { q: "klawiatura", category, status: "active", sort: "name-asc" })

    const href = screen.getByRole("link", { name: "Stan magazynowy" }).getAttribute("href")!
    const params = new URL(href, "http://localhost").searchParams
    expect(Object.fromEntries(params)).toEqual({
      q: "klawiatura",
      category,
      status: "active",
      sort: "stock-asc",
    })
  })
})
