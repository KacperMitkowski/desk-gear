import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { OrdersEmptyState } from "./orders-empty-state"

describe("OrdersEmptyState", () => {
  it("shows the title, the description and a button leading to the product list", () => {
    render(<OrdersEmptyState />)

    expect(screen.getByRole("heading", { name: "Nie masz jeszcze zamówień" })).toBeInTheDocument()
    expect(screen.getByText("Gdy złożysz zamówienie, zobaczysz je tutaj.")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Przeglądaj produkty" })).toHaveAttribute(
      "href",
      "/products",
    )
  })
})
