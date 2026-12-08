import { act, fireEvent, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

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

describe("AdminOrdersFilters: szukanie", () => {
  const search = () => screen.getByRole("searchbox", { name: "Szukaj po numerze lub e-mailu" })

  beforeEach(() => {
    router.replace.mockReset()
    vi.useFakeTimers()
  })
  afterEach(() => vi.useRealTimers())

  it("zapisuje q w adresie 300 ms po ostatnim znaku, a nie wcześniej", () => {
    render(<AdminOrdersFilters filters={{}} />)

    fireEvent.change(search(), { target: { value: "jan" } })
    act(() => vi.advanceTimersByTime(299))
    expect(router.replace).not.toHaveBeenCalled()

    act(() => vi.advanceTimersByTime(1))
    expect(router.replace).toHaveBeenCalledExactlyOnceWith("/admin/orders?q=jan", {
      scroll: false,
    })
  })

  it("kolejny znak przesuwa termin: do adresu trafia tylko ostateczny tekst", () => {
    render(<AdminOrdersFilters filters={{}} />)

    fireEvent.change(search(), { target: { value: "DG" } })
    act(() => vi.advanceTimersByTime(200))
    fireEvent.change(search(), { target: { value: "DG-2026" } })
    act(() => vi.advanceTimersByTime(299))
    expect(router.replace).not.toHaveBeenCalled()

    act(() => vi.advanceTimersByTime(1))
    expect(router.replace).toHaveBeenCalledExactlyOnceWith("/admin/orders?q=DG-2026", {
      scroll: false,
    })
  })

  it("niesie pozostałe filtry i nie niesie strony", () => {
    render(<AdminOrdersFilters filters={{ status: "PAID", from: "2026-03-01" }} />)

    fireEvent.change(search(), { target: { value: "jan" } })
    act(() => vi.advanceTimersByTime(300))

    expect(router.replace).toHaveBeenLastCalledWith(
      "/admin/orders?status=PAID&from=2026-03-01&q=jan",
      { scroll: false },
    )
  })

  it("pokazuje wartość z adresu, a skasowanie tekstu usuwa q z adresu", () => {
    render(<AdminOrdersFilters filters={{ q: "anna" }} />)

    expect(search()).toHaveValue("anna")
    fireEvent.change(search(), { target: { value: "" } })
    act(() => vi.advanceTimersByTime(300))

    expect(router.replace).toHaveBeenLastCalledWith("/admin/orders", { scroll: false })
  })

  it("„Wyczyść filtry” pojawia się, gdy ustawione jest tylko szukanie, i czyści pole oraz adres", () => {
    const { rerender } = render(<AdminOrdersFilters filters={{ q: "anna" }} />)

    fireEvent.click(screen.getByRole("button", { name: "Wyczyść filtry" }))
    expect(router.replace).toHaveBeenLastCalledWith("/admin/orders", { scroll: false })

    rerender(<AdminOrdersFilters filters={{}} />)
    expect(search()).toHaveValue("")
    expect(screen.queryByRole("button", { name: "Wyczyść filtry" })).not.toBeInTheDocument()
  })

  it("„Wyczyść filtry” odwołuje oczekujące szukanie", () => {
    render(<AdminOrdersFilters filters={{ status: "PAID" }} />)

    fireEvent.change(search(), { target: { value: "jan" } })
    fireEvent.click(screen.getByRole("button", { name: "Wyczyść filtry" }))
    router.replace.mockClear()
    act(() => vi.advanceTimersByTime(500))

    expect(router.replace).not.toHaveBeenCalled()
  })
})
