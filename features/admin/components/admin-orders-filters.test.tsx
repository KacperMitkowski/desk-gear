import { fireEvent, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

const router = vi.hoisted(() => ({ replace: vi.fn() }))
vi.mock("next/navigation", () => ({ useRouter: () => router }))

import { AdminOrdersFilters } from "./admin-orders-filters"

const statusSelect = () => screen.getByRole("combobox", { name: "Status" })

describe("AdminOrdersFilters", () => {
  beforeEach(() => router.replace.mockReset())

  it("oferuje „Wszystkie statusy” i 6 statusów z polskimi nazwami", async () => {
    const user = userEvent.setup()
    render(<AdminOrdersFilters filters={{}} />)

    expect(statusSelect()).toHaveTextContent("Wszystkie statusy")
    await user.click(statusSelect())

    const labels = screen.getAllByRole("option").map((option) => option.textContent)
    expect(labels).toEqual([
      "Wszystkie statusy",
      "Oczekuje na płatność",
      "Opłacone",
      "W realizacji",
      "Wysłane",
      "Dostarczone",
      "Anulowane",
    ])
  })

  it("wybór statusu zapisuje go w adresie przez router.replace", async () => {
    const user = userEvent.setup()
    render(<AdminOrdersFilters filters={{}} />)

    await user.click(statusSelect())
    await user.click(screen.getByRole("option", { name: "Wysłane" }))

    expect(router.replace).toHaveBeenLastCalledWith("/admin/orders?status=SHIPPED", {
      scroll: false,
    })
  })

  it("wybór „Wszystkie statusy” usuwa status z adresu i wraca na pierwszą stronę", async () => {
    const user = userEvent.setup()
    render(<AdminOrdersFilters filters={{ status: "PAID" }} />)

    expect(statusSelect()).toHaveTextContent("Opłacone")
    await user.click(statusSelect())
    await user.click(screen.getByRole("option", { name: "Wszystkie statusy" }))

    expect(router.replace).toHaveBeenLastCalledWith("/admin/orders", { scroll: false })
  })

  it("„Wyczyść filtry” jest tylko przy ustawionym filtrze i czyści adres", async () => {
    const user = userEvent.setup()
    const { rerender } = render(<AdminOrdersFilters filters={{}} />)

    expect(screen.queryByRole("button", { name: "Wyczyść filtry" })).not.toBeInTheDocument()

    rerender(<AdminOrdersFilters filters={{ status: "CANCELLED" }} />)
    await user.click(screen.getByRole("button", { name: "Wyczyść filtry" }))

    expect(router.replace).toHaveBeenLastCalledWith("/admin/orders", { scroll: false })
  })

  it("zmiana daty zapisuje ją w adresie obok pozostałych filtrów i nie niesie strony", () => {
    render(<AdminOrdersFilters filters={{ status: "PAID", from: "2026-03-01" }} />)

    fireEvent.change(screen.getByLabelText("Do"), { target: { value: "2026-03-15" } })

    expect(router.replace).toHaveBeenLastCalledWith(
      "/admin/orders?status=PAID&from=2026-03-01&to=2026-03-15",
      { scroll: false },
    )
  })

  it("wyczyszczenie pola daty usuwa ją z adresu", () => {
    render(<AdminOrdersFilters filters={{ from: "2026-03-01", to: "2026-03-15" }} />)

    fireEvent.change(screen.getByLabelText("Od"), { target: { value: "" } })

    expect(router.replace).toHaveBeenLastCalledWith("/admin/orders?to=2026-03-15", {
      scroll: false,
    })
  })

  it("„Wyczyść filtry” pojawia się, gdy ustawiona jest tylko data, i czyści też daty", async () => {
    const user = userEvent.setup()
    render(<AdminOrdersFilters filters={{ to: "2026-03-15" }} />)

    await user.click(screen.getByRole("button", { name: "Wyczyść filtry" }))

    expect(router.replace).toHaveBeenLastCalledWith("/admin/orders", { scroll: false })
  })
})
