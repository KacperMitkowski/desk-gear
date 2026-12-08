import { render, screen, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { DashboardLowStock } from "./dashboard-low-stock"

describe("DashboardLowStock", () => {
  it("pokazuje nagłówek z liczbą wariantów, a w każdej pozycji nazwę produktu, atrybuty pod nią i stan, bez linku", () => {
    render(
      <DashboardLowStock
        count={12}
        variants={[
          {
            id: "v1",
            productName: "Klawiatura Alfa",
            attributes: "Układ: TKL · Kolor: Czarny",
            stock: 0,
          },
          { id: "v2", productName: "Mysz Beta", attributes: "DPI: 1600", stock: 5 },
        ]}
      />,
    )

    expect(screen.getByRole("heading", { name: "Niski stan magazynowy" })).toBeInTheDocument()
    expect(screen.getByText("Liczba wariantów: 12")).toBeInTheDocument()
    const [first, second] = screen.getAllByRole("listitem") as [HTMLElement, HTMLElement]
    expect(screen.getAllByRole("listitem")).toHaveLength(2)
    expect(within(first).getByText("Klawiatura Alfa")).toBeInTheDocument()
    expect(within(first).getByText("Układ: TKL · Kolor: Czarny")).toBeInTheDocument()
    expect(within(first).getByText("Stan: 0")).toBeInTheDocument()
    expect(within(second).getByText("Stan: 5")).toBeInTheDocument()
    expect(screen.queryByRole("link")).not.toBeInTheDocument()
  })

  it("z pustą listą pokazuje komunikat o wystarczającym stanie zamiast listy", () => {
    render(<DashboardLowStock count={0} variants={[]} />)

    expect(screen.getByText("Wszystkie warianty mają wystarczający stan")).toBeInTheDocument()
    expect(screen.queryByRole("list")).not.toBeInTheDocument()
    expect(screen.getByText("Liczba wariantów: 0")).toBeInTheDocument()
  })
})
