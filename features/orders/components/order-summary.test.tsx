import { screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { renderWithIntl } from "@/tests/intl"

import { toMoney } from "@/lib/money/types"

import { OrderSummary } from "./order-summary"

const AMOUNTS = {
  subtotal: toMoney("500.00"),
  shipping: toMoney("15.00"),
  total: toMoney("515.00"),
}

describe("OrderSummary", () => {
  it("w „pl” pokazuje nagłówek, etykiety kwot i polską nazwę sposobu dostawy", () => {
    renderWithIntl(<OrderSummary {...AMOUNTS} shippingMethod="COURIER" />)

    expect(screen.getByRole("heading", { name: "Podsumowanie" })).toBeInTheDocument()
    expect(screen.getByText("Wartość produktów")).toBeInTheDocument()
    expect(screen.getByText("Dostawa: Kurier")).toBeInTheDocument()
    expect(screen.getByText("Razem")).toBeInTheDocument()
    expect(screen.getByText(/^500,00\szł$/)).toBeInTheDocument()
    expect(screen.getByText(/^15,00\szł$/)).toBeInTheDocument()
    expect(screen.getByText(/^515,00\szł$/)).toBeInTheDocument()
  })

  it("dla sposobu dostawy bez tłumaczenia pokazuje zapisaną wartość", () => {
    renderWithIntl(<OrderSummary {...AMOUNTS} shippingMethod="DRONE" />)

    expect(screen.getByText("Dostawa: DRONE")).toBeInTheDocument()
  })

  it("w „en” z komunikatem EN pokazuje nagłówek, etykiety i nazwę dostawy po angielsku", () => {
    renderWithIntl(<OrderSummary {...AMOUNTS} shippingMethod="COURIER" />, {
      locale: "en",
      messages: {
        orders: {
          details: {
            summary: {
              title: "Summary",
              subtotal: "Products subtotal",
              shipping: "Delivery: {method}",
              total: "Total",
            },
            shippingMethods: { COURIER: "Courier" },
          },
        },
      },
    })

    expect(screen.getByRole("heading", { name: "Summary" })).toBeInTheDocument()
    expect(screen.getByText("Products subtotal")).toBeInTheDocument()
    expect(screen.getByText("Delivery: Courier")).toBeInTheDocument()
    expect(screen.getByText("Total")).toBeInTheDocument()
  })
})
