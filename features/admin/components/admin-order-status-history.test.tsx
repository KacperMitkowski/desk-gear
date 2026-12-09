import { render, screen, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import type { AdminOrderStatusEntry } from "@/features/orders/types"

import { AdminOrderStatusHistory } from "./admin-order-status-history"

describe("AdminOrderStatusHistory", () => {
  it("lists each change in the given order with the status label, the Warsaw time and the author's e-mail, or System without an author", () => {
    const history: AdminOrderStatusEntry[] = [
      { status: "PENDING", changedAt: new Date("2026-07-01T10:05:00Z"), authorEmail: null },
      {
        status: "PAID",
        changedAt: new Date("2026-12-08T09:30:00Z"),
        authorEmail: "admin@desk-gear.test",
      },
    ]
    render(<AdminOrderStatusHistory history={history} />)

    expect(screen.getByRole("heading", { name: "Historia statusów" })).toBeInTheDocument()
    expect(screen.getByRole("list").tagName).toBe("OL")
    const entries = within(screen.getByRole("list")).getAllByRole("listitem")
    expect(entries.map((entry) => entry.textContent)).toEqual([
      "Oczekuje na płatność01.07.2026, 12:05System",
      "Opłacone08.12.2026, 10:30admin@desk-gear.test",
    ])
    expect(screen.queryByText("Brak historii statusów")).not.toBeInTheDocument()
  })

  it("keeps the heading and shows the empty text and no list when the order has no status changes", () => {
    render(<AdminOrderStatusHistory history={[]} />)

    expect(screen.getByRole("heading", { name: "Historia statusów" })).toBeInTheDocument()
    expect(screen.getByText("Brak historii statusów")).toBeInTheDocument()
    expect(screen.queryByRole("list")).not.toBeInTheDocument()
  })
})
