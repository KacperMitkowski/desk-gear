import { act, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

const router = vi.hoisted(() => ({ replace: vi.fn() }))
vi.mock("next/navigation", () => ({ useRouter: () => router }))

import { FilterSidebar, type FilterSidebarProps } from "./filter-sidebar"

function sidebar(current: Partial<FilterSidebarProps["current"]> = {}) {
  return (
    <FilterSidebar
      categories={[
        { slug: "keyboards", name: "Klawiatury" },
        { slug: "mice", name: "Myszki" },
      ]}
      brands={["Alfa"]}
      current={{ category: [], brand: [], inStock: false, sort: "newest", ...current }}
    />
  )
}

const categoryTrigger = () => screen.getByRole("button", { name: /^Kategoria/ })
const option = (name: string) => screen.getByRole("menuitemcheckbox", { name })
const waitForDebounce = () => act(() => new Promise((resolve) => setTimeout(resolve, 350)))

describe("FilterSidebar", () => {
  beforeEach(() => router.replace.mockReset())

  it("kilka kategorii trafia do URL-a", async () => {
    const user = userEvent.setup()
    render(sidebar())

    await user.click(categoryTrigger())
    await user.click(option("Klawiatury"))
    await user.click(option("Myszki"))
    await waitForDebounce()

    expect(router.replace).toHaveBeenLastCalledWith("/products?category=keyboards&category=mice", {
      scroll: false,
    })
  })

  it("powrót własnej nawigacji nie kasuje opcji zaznaczonej w międzyczasie", async () => {
    const user = userEvent.setup()
    const { rerender } = render(sidebar())

    await user.click(categoryTrigger())
    await user.click(option("Klawiatury"))
    await waitForDebounce()
    await user.click(option("Myszki"))
    rerender(sidebar({ category: ["keyboards"] }))

    expect(categoryTrigger()).toHaveTextContent("Klawiatury, Myszki")
    await waitForDebounce()
    expect(router.replace).toHaveBeenLastCalledWith("/products?category=keyboards&category=mice", {
      scroll: false,
    })
  })

  it("zmiana filtra z zewnątrz aktualizuje formularz bez dodatkowej nawigacji", async () => {
    const { rerender } = render(sidebar({ category: ["keyboards"] }))

    rerender(sidebar({ category: ["mice"] }))
    await waitForDebounce()

    expect(categoryTrigger()).toHaveTextContent("Myszki")
    expect(router.replace).not.toHaveBeenCalled()
  })

  it("reset czyści filtry i URL", async () => {
    const user = userEvent.setup()
    render(sidebar({ category: ["keyboards"], brand: ["Alfa"] }))

    await user.click(screen.getByRole("button", { name: "Wyczyść filtry" }))
    await waitForDebounce()

    expect(categoryTrigger()).toHaveTextContent("Wszystkie kategorie")
    expect(router.replace).toHaveBeenCalledExactlyOnceWith("/products", { scroll: false })
  })
})
