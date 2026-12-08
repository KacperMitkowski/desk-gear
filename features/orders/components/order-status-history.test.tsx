import { render, screen, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import type { OrderStatusEntry } from "@/features/orders/types"

import { OrderStatusHistory } from "./order-status-history"

describe("OrderStatusHistory", () => {
  it("lists each change in the given order with the Polish status label and the Warsaw time, nothing else", () => {
    const history: OrderStatusEntry[] = [
      { status: "PENDING", changedAt: new Date("2026-07-01T10:05:00Z") },
      { status: "PAID", changedAt: new Date("2026-12-08T09:30:00Z") },
    ]
    render(<OrderStatusHistory history={history} />)

    expect(screen.getByRole("heading", { name: "Historia statusów" })).toBeInTheDocument()
    const entries = within(screen.getByRole("list")).getAllByRole("listitem")
    expect(screen.getByRole("list").tagName).toBe("OL")
    expect(entries.map((entry) => entry.textContent)).toEqual([
      "Oczekuje na płatność01.07.2026, 12:05",
      "Opłacone08.12.2026, 10:30",
    ])
    expect(screen.queryByText("Brak historii statusów")).not.toBeInTheDocument()
  })

  it("shows the empty text and no list when the order has no status changes", () => {
    render(<OrderStatusHistory history={[]} />)

    expect(screen.getByRole("heading", { name: "Historia statusów" })).toBeInTheDocument()
    expect(screen.getByText("Brak historii statusów")).toBeInTheDocument()
    expect(screen.queryByRole("list")).not.toBeInTheDocument()
  })
})
