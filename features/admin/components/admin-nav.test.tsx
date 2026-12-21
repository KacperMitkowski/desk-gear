import { screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

const mockUsePathname = vi.hoisted(() => vi.fn<() => string | null>())
vi.mock("next/navigation", () => ({ usePathname: mockUsePathname }))

import { renderWithIntl } from "@/tests/intl"

import { AdminNav } from "./admin-nav"

describe("AdminNav", () => {
  beforeEach(() => mockUsePathname.mockReset())

  it("pokazuje linki Dashboard, Produkty, Zamówienia i Recenzje z adresami panelu, w tej kolejności", () => {
    mockUsePathname.mockReturnValue("/admin")
    renderWithIntl(<AdminNav />)

    expect(screen.getByRole("link", { name: "Dashboard" })).toHaveAttribute("href", "/admin")
    expect(screen.getByRole("link", { name: "Produkty" })).toHaveAttribute(
      "href",
      "/admin/products",
    )
    expect(screen.getByRole("link", { name: "Zamówienia" })).toHaveAttribute(
      "href",
      "/admin/orders",
    )
    expect(screen.getByRole("link", { name: "Recenzje" })).toHaveAttribute("href", "/admin/reviews")
    expect(screen.getAllByRole("link").map((link) => link.textContent)).toEqual([
      "Dashboard",
      "Produkty",
      "Zamówienia",
      "Recenzje",
    ])
  })

  it("na /admin oznacza aria-current tylko Dashboard", () => {
    mockUsePathname.mockReturnValue("/admin")
    renderWithIntl(<AdminNav />)

    expect(screen.getByRole("link", { name: "Dashboard" })).toHaveAttribute("aria-current", "page")
    expect(screen.getByRole("link", { name: "Produkty" })).not.toHaveAttribute("aria-current")
    expect(screen.getByRole("link", { name: "Zamówienia" })).not.toHaveAttribute("aria-current")
  })

  it("na /admin/products/... oznacza aria-current tylko Produkty", () => {
    mockUsePathname.mockReturnValue("/admin/products/some-id/edit")
    renderWithIntl(<AdminNav />)

    expect(screen.getByRole("link", { name: "Produkty" })).toHaveAttribute("aria-current", "page")
    expect(screen.getByRole("link", { name: "Dashboard" })).not.toHaveAttribute("aria-current")
    expect(screen.getByRole("link", { name: "Zamówienia" })).not.toHaveAttribute("aria-current")
  })

  it("na /admin/reviews oznacza aria-current tylko Recenzje", () => {
    mockUsePathname.mockReturnValue("/admin/reviews")
    renderWithIntl(<AdminNav />)

    expect(screen.getByRole("link", { name: "Recenzje" })).toHaveAttribute("aria-current", "page")
    expect(screen.getByRole("link", { name: "Dashboard" })).not.toHaveAttribute("aria-current")
    expect(screen.getByRole("link", { name: "Produkty" })).not.toHaveAttribute("aria-current")
    expect(screen.getByRole("link", { name: "Zamówienia" })).not.toHaveAttribute("aria-current")
  })
})
