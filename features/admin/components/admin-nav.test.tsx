import { screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

const mockUsePathname = vi.hoisted(() => vi.fn<() => string | null>())
vi.mock("next/navigation", () => ({ usePathname: mockUsePathname }))

import { renderWithIntl } from "@/tests/intl"

import { AdminNav } from "./admin-nav"

describe("AdminNav", () => {
  beforeEach(() => mockUsePathname.mockReset())

  it("pokazuje linki Dashboard, Produkty i Zamówienia z adresami panelu", () => {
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
})
