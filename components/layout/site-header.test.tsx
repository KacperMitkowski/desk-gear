import { render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import type { Cart, CartContext } from "@/features/cart/types"
import { reportError } from "@/lib/observability/report-error"

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}))

// Sesja i odczyt koszyka to granica z bazą i cookies, a raport do Sentry to świat zewnętrzny.
const cart = vi.hoisted(() => ({
  getCartContext: vi.fn<() => Promise<CartContext>>(),
  getCart: vi.fn<(ctx: CartContext) => Promise<Cart>>(),
}))
vi.mock("@/lib/auth/auth", () => ({ auth: async () => null }))
vi.mock("@/features/cart/context", () => ({ getCartContext: cart.getCartContext }))
vi.mock("@/features/cart/services/cart.service", () => ({ getCart: cart.getCart }))
vi.mock("@/components/layout/user-menu", () => ({ UserMenu: () => null }))
vi.mock("@/lib/observability/report-error", () => ({ reportError: vi.fn() }))

import { SiteHeader } from "./site-header"

describe("SiteHeader", () => {
  beforeEach(() => {
    vi.mocked(reportError).mockReset()
    vi.mocked(reportError).mockResolvedValue(undefined)
  })

  it("błąd odczytu koszyka jest raportowany, nadal logowany, a header pokazuje 0", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {})
    const failure = new Error("db down")
    cart.getCartContext.mockResolvedValue({ kind: "guest", guestToken: "token-1" })
    cart.getCart.mockRejectedValue(failure)

    render(await SiteHeader())

    expect(reportError).toHaveBeenCalledTimes(1)
    expect(reportError).toHaveBeenCalledWith(failure, expect.any(Object))
    expect(consoleError).toHaveBeenCalledWith(
      "[site-header] Nie udało się odczytać koszyka",
      failure,
    )
    const link = screen.getByRole("link", { name: "Koszyk, liczba produktów: 0" })
    expect(link.textContent).toBe("")
    consoleError.mockRestore()
  })
})
