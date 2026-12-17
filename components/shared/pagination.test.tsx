import { screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

// next/link sprowadzamy do zwykłego <a> (jsdom nie ma routera).
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: unknown; children: React.ReactNode }) => (
    <a href={typeof href === "string" ? href : "#"} {...rest}>
      {children}
    </a>
  ),
}))

import { renderWithIntl } from "@/tests/intl"

import { Pagination } from "./pagination"

describe("Pagination", () => {
  it("nie renderuje się gdy jest tylko jedna strona (pageCount <= 1)", () => {
    const buildHref = vi.fn((p: number) => `/x?page=${p}`)
    renderWithIntl(<Pagination page={1} pageCount={1} buildHref={buildHref} />)

    expect(screen.queryByRole("navigation")).toBeNull()
    expect(buildHref).not.toHaveBeenCalled()
  })

  it("renderuje prev/next + status gdy jest więcej stron", () => {
    renderWithIntl(<Pagination page={2} pageCount={5} buildHref={(p) => `/x?page=${p}`} />)

    expect(screen.getByRole("navigation", { name: "Paginacja" })).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Poprzednia" })).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Następna" })).toBeInTheDocument()
    expect(screen.getByText("Strona 2 z 5")).toBeInTheDocument()
  })

  it("buduje hrefy prev (page-1) i next (page+1) przez buildHref", () => {
    renderWithIntl(<Pagination page={3} pageCount={5} buildHref={(p) => `/x?page=${p}`} />)

    expect(screen.getByRole("link", { name: "Poprzednia" })).toHaveAttribute("href", "/x?page=2")
    expect(screen.getByRole("link", { name: "Następna" })).toHaveAttribute("href", "/x?page=4")
  })

  it("na pierwszej stronie wyłącza 'Poprzednia', zostawia aktywne 'Następna'", () => {
    renderWithIntl(<Pagination page={1} pageCount={3} buildHref={(p) => `/x?page=${p}`} />)

    expect(screen.getByRole("button", { name: "Poprzednia" })).toBeDisabled()
    expect(screen.queryByRole("link", { name: "Poprzednia" })).toBeNull()
    expect(screen.getByRole("link", { name: "Następna" })).toHaveAttribute("href", "/x?page=2")
  })

  it("na ostatniej stronie wyłącza 'Następna'", () => {
    renderWithIntl(<Pagination page={3} pageCount={3} buildHref={(p) => `/x?page=${p}`} />)

    expect(screen.getByRole("button", { name: "Następna" })).toBeDisabled()
    expect(screen.queryByRole("link", { name: "Następna" })).toBeNull()
    expect(screen.getByRole("link", { name: "Poprzednia" })).toHaveAttribute("href", "/x?page=2")
  })
})

describe("Pagination w języku EN", () => {
  it("pokazuje teksty EN, gdy komunikat EN jest w providerze", () => {
    renderWithIntl(<Pagination page={2} pageCount={5} buildHref={(p) => `/x?page=${p}`} />, {
      locale: "en",
      messages: {
        pagination: {
          label: "Pagination",
          prev: "Previous",
          next: "Next",
          status: "Page {page} of {pageCount}",
        },
      },
    })

    expect(screen.getByRole("navigation", { name: "Pagination" })).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Previous" })).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Next" })).toBeInTheDocument()
    expect(screen.getByText("Page 2 of 5")).toBeInTheDocument()
  })
})
