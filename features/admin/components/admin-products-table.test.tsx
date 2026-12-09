import { render, screen, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"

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
}

describe("AdminProductsTable", () => {
  it("pokazuje kolumny listy produktów jako nagłówki tabeli", () => {
    render(<AdminProductsTable products={[keyboard]} />)

    const headers = screen.getAllByRole("columnheader").map((header) => header.textContent)
    expect(headers).toEqual([
      "Nazwa",
      "Kategoria",
      "Marka",
      "Warianty",
      "Cena od-do",
      "Stan magazynowy",
      "Status",
    ])
    expect(screen.getByRole("table", { name: "Lista produktów" })).toBeInTheDocument()
  })

  it("pokazuje produkt w wierszu: nazwę, kategorię, markę, liczbę wariantów, zakres cen, stan i status", () => {
    render(<AdminProductsTable products={[keyboard]} />)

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
    ])
  })

  it("nazwa produktu jest zwykłym tekstem, bez linku", () => {
    render(<AdminProductsTable products={[keyboard, mouse]} />)

    expect(screen.queryByRole("link")).not.toBeInTheDocument()
  })

  it("pokazuje wyłączony produkt bez marki z pustą komórką marki i statusem „Wyłączony”", () => {
    render(<AdminProductsTable products={[mouse]} />)

    const row = screen.getByRole("row", { name: /Mysz Beta/ })
    const cells = within(row).getAllByRole("cell")
    expect(cells[1]).toBeEmptyDOMElement()
    expect(cells[5]).toHaveTextContent("Wyłączony")
  })

  it("pokazuje produkt bez wariantów z myślnikiem zamiast zakresu cen", () => {
    render(
      <AdminProductsTable
        products={[{ ...mouse, variantCount: 0, priceFrom: null, priceTo: null }]}
      />,
    )

    const row = screen.getByRole("row", { name: /Mysz Beta/ })
    expect(within(row).getAllByRole("cell")[3]).toHaveTextContent("—")
  })
})
