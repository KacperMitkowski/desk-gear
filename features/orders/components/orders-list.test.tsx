import { screen, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { renderWithIntl } from "@/tests/intl"

import { toMoney } from "@/lib/money/types"

import type { OrderListItem } from "../types"
import { OrdersList } from "./orders-list"

const ORDERS: OrderListItem[] = [
  {
    orderNumber: "DG-2026-0007",
    createdAt: new Date("2026-03-05T23:30:00Z"),
    status: "SHIPPED",
    total: toMoney("1234.50"),
  },
  {
    orderNumber: "ORD-0001",
    createdAt: new Date("2026-01-02T10:00:00Z"),
    status: "CANCELLED",
    total: toMoney("249.00"),
  },
]

describe("OrdersList", () => {
  it("renders a semantic table with the column headers Numer, Data, Status, Kwota inside a horizontally scrolling wrapper", () => {
    renderWithIntl(<OrdersList orders={ORDERS} />)

    const table = screen.getByRole("table")
    expect(screen.getAllByRole("columnheader").map((header) => header.textContent)).toEqual([
      "Numer",
      "Data",
      "Status",
      "Kwota",
    ])
    expect(table.parentElement).toHaveClass("overflow-x-auto")
  })

  it("shows each order as a row with the number linking to its detail URL, the Warsaw date, the Polish status and the money total", () => {
    renderWithIntl(<OrdersList orders={ORDERS} />)

    const rows = screen.getAllByRole("row").slice(1)
    expect(rows).toHaveLength(2)

    const first = within(rows[0]!)
    expect(first.getByRole("link", { name: "DG-2026-0007" })).toHaveAttribute(
      "href",
      "/account/orders/DG-2026-0007",
    )
    expect(first.getByText("06.03.2026")).toBeInTheDocument()
    expect(first.getByText("Wysłane")).toBeInTheDocument()
    expect(first.getByText(/^1234,50\szł$/)).toBeInTheDocument()

    // Zamówienie z seeda (numer ORD-) ma te same kolumny co każde inne (R17).
    const second = within(rows[1]!)
    expect(second.getByRole("link", { name: "ORD-0001" })).toHaveAttribute(
      "href",
      "/account/orders/ORD-0001",
    )
    expect(second.getByText("02.01.2026")).toBeInTheDocument()
    expect(second.getByText("Anulowane")).toBeInTheDocument()
    expect(second.getByText(/^249,00\szł$/)).toBeInTheDocument()
  })

  it("w „en” z komunikatem EN pokazuje nagłówki kolumn i status po angielsku", () => {
    renderWithIntl(<OrdersList orders={ORDERS} />, {
      locale: "en",
      messages: {
        orders: {
          list: { columns: { number: "Number", date: "Date", status: "Status", total: "Total" } },
          statuses: { SHIPPED: "Shipped", CANCELLED: "Cancelled" },
        },
      },
    })

    expect(screen.getAllByRole("columnheader").map((header) => header.textContent)).toEqual([
      "Number",
      "Date",
      "Status",
      "Total",
    ])
    expect(screen.getByText("Shipped")).toBeInTheDocument()
    expect(screen.getByText("Cancelled")).toBeInTheDocument()
  })
})
