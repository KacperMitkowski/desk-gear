import { act, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { NextIntlClientProvider } from "next-intl"
import type { ReactNode } from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"

const router = vi.hoisted(() => ({ replace: vi.fn() }))
vi.mock("next/navigation", () => ({ useRouter: () => router }))

import { messages } from "@/i18n/messages"
import { renderWithIntl } from "@/tests/intl"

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

// `rerender` z `renderWithIntl` gubi provider, więc testy z ponownym renderem używają `wrapper`.
function IntlWrapper({ children }: { children: ReactNode }) {
  return (
    <NextIntlClientProvider locale="pl" messages={messages}>
      {children}
    </NextIntlClientProvider>
  )
}

const categoryTrigger = () => screen.getByRole("button", { name: /^Kategoria/ })
const option = (name: string) => screen.getByRole("menuitemcheckbox", { name })
const waitForDebounce = () => act(() => new Promise((resolve) => setTimeout(resolve, 350)))

describe("FilterSidebar", () => {
  beforeEach(() => router.replace.mockReset())

  it("kilka kategorii trafia do URL-a", async () => {
    const user = userEvent.setup()
    render(sidebar(), { wrapper: IntlWrapper })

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
    const { rerender } = render(sidebar(), { wrapper: IntlWrapper })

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
    const { rerender } = render(sidebar({ category: ["keyboards"] }), { wrapper: IntlWrapper })

    rerender(sidebar({ category: ["mice"] }))
    await waitForDebounce()

    expect(categoryTrigger()).toHaveTextContent("Myszki")
    expect(router.replace).not.toHaveBeenCalled()
  })

  it("reset czyści filtry i URL", async () => {
    const user = userEvent.setup()
    render(sidebar({ category: ["keyboards"], brand: ["Alfa"] }), { wrapper: IntlWrapper })

    await user.click(screen.getByRole("button", { name: "Wyczyść filtry" }))
    await waitForDebounce()

    expect(categoryTrigger()).toHaveTextContent("Wszystkie kategorie")
    expect(router.replace).toHaveBeenCalledExactlyOnceWith("/products", { scroll: false })
  })

  it("w języku en z komunikatem EN pokazuje nagłówek, etykiety i reset po angielsku", () => {
    renderWithIntl(sidebar(), {
      locale: "en",
      messages: {
        products: {
          list: {
            filters: {
              heading: "Filters",
              category: "Category",
              allCategories: "All categories",
              brand: "Brand",
              allBrands: "All brands",
              price: "Price",
              priceRanges: {
                all: "All prices",
                to250: "Up to PLN 250",
                from250to500: "PLN 250 – 500",
                from500to1500: "PLN 500 – 1,500",
                from1500to3000: "PLN 1,500 – 3,000",
                from3000: "PLN 3,000 and more",
              },
              inStock: "In stock only",
              reset: "Clear filters",
            },
          },
        },
      },
    })

    expect(screen.getByRole("heading", { name: "Filters" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /^Category/ })).toBeInTheDocument()
    expect(screen.getByRole("radio", { name: "Up to PLN 250" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Clear filters" })).toBeInTheDocument()
  })
})
