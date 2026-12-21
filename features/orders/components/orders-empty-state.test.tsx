import { screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { renderWithIntl } from "@/tests/intl"

import { OrdersEmptyState } from "./orders-empty-state"

describe("OrdersEmptyState", () => {
  it("shows the title, the description and a button leading to the product list", () => {
    renderWithIntl(<OrdersEmptyState />)

    expect(screen.getByRole("heading", { name: "Nie masz jeszcze zamówień" })).toBeInTheDocument()
    expect(screen.getByText("Gdy złożysz zamówienie, zobaczysz je tutaj.")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Przeglądaj produkty" })).toHaveAttribute(
      "href",
      "/products",
    )
  })

  it("w „en” z komunikatem EN pokazuje teksty po angielsku", () => {
    renderWithIntl(<OrdersEmptyState />, {
      locale: "en",
      messages: {
        orders: {
          empty: {
            title: "You have no orders yet",
            description: "Once you place an order, you will see it here.",
            action: "Browse products",
          },
        },
      },
    })

    expect(screen.getByRole("heading", { name: "You have no orders yet" })).toBeInTheDocument()
    expect(screen.getByText("Once you place an order, you will see it here.")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Browse products" })).toHaveAttribute(
      "href",
      "/products",
    )
  })
})
