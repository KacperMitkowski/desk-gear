import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

const router = vi.hoisted(() => ({ replace: vi.fn() }))
vi.mock("next/navigation", () => ({ useRouter: () => router }))

import { AdminOrdersEmptyState } from "./admin-orders-empty-state"

describe("AdminOrdersEmptyState", () => {
  beforeEach(() => router.replace.mockReset())

  it("bez filtra pokazuje „Brak zamówień” i żadnego przycisku", () => {
    render(<AdminOrdersEmptyState filtered={false} />)

    expect(screen.getByRole("heading", { name: "Brak zamówień" })).toBeInTheDocument()
    expect(screen.queryByRole("button")).not.toBeInTheDocument()
  })

  it("z filtrem pokazuje „Brak zamówień pasujących do filtrów” i „Wyczyść filtry”, które czyści adres", async () => {
    const user = userEvent.setup()
    render(<AdminOrdersEmptyState filtered />)

    expect(
      screen.getByRole("heading", { name: "Brak zamówień pasujących do filtrów" }),
    ).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Wyczyść filtry" }))

    expect(router.replace).toHaveBeenCalledWith("/admin/orders", { scroll: false })
  })
})
