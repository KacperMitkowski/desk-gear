import { screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import type { Cart, CartContext } from "@/features/cart/types"
import type { Money } from "@/lib/money/types"

const location = vi.hoisted(() => ({ pathname: "/" }))
vi.mock("next/navigation", () => ({
  usePathname: () => location.pathname,
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ refresh: vi.fn() }),
}))

// SiteHeader: sesja i odczyt koszyka to granica z bazą i cookies, więc mockowane.
const cart = vi.hoisted(() => ({
  getCartContext: vi.fn<() => Promise<CartContext>>(),
  getCart: vi.fn<(ctx: CartContext) => Promise<Cart>>(),
}))
vi.mock("@/lib/auth/auth", () => ({ auth: async () => null }))
vi.mock("@/features/cart/context", () => ({ getCartContext: cart.getCartContext }))
vi.mock("@/features/cart/services/cart.service", () => ({ getCart: cart.getCart }))
// UserMenu ciągnie Server Action (Auth.js + Prisma); niepotrzebny dla gościa.
vi.mock("@/components/layout/user-menu", () => ({ UserMenu: () => null }))

import { renderWithIntl } from "@/tests/intl"

import { HeaderCart } from "./header-cart"
import { SiteHeader } from "./site-header"

describe("HeaderCart", () => {
  beforeEach(() => Object.assign(location, { pathname: "/" }))

  it("link prowadzi do /cart", () => {
    renderWithIntl(<HeaderCart itemCount={2} />)
    expect(screen.getByRole("link").getAttribute("href")).toBe("/cart")
  })

  it("przy pustym koszyku nie pokazuje badge", () => {
    renderWithIntl(<HeaderCart itemCount={0} />)
    expect(screen.getByRole("link").textContent).toBe("")
  })

  it.each([
    [3, "3"],
    [99, "99"],
    [100, "99+"],
  ])("przy %i sztukach badge pokazuje %s", (itemCount, label) => {
    renderWithIntl(<HeaderCart itemCount={itemCount} />)
    expect(screen.getByRole("link").textContent).toBe(label)
  })

  it("aria-label niesie dokładną liczbę sztuk, także powyżej 99", () => {
    renderWithIntl(<HeaderCart itemCount={150} />)
    expect(screen.getByRole("link", { name: "Koszyk, liczba produktów: 150" })).toBeTruthy()
  })

  it.each(["/login", "/register"])("na %s ikona koszyka nie jest renderowana", (pathname) => {
    location.pathname = pathname
    renderWithIntl(<HeaderCart itemCount={3} />)
    expect(screen.queryByRole("link")).toBeNull()
  })

  it("w języku en z komunikatem EN aria-label koszyka jest po angielsku", () => {
    renderWithIntl(<HeaderCart itemCount={3} />, {
      locale: "en",
      messages: { layout: { header: { cartWithCount: "Cart, items: {count}" } } },
    })

    expect(screen.getByRole("link", { name: "Cart, items: 3" })).toBeTruthy()
  })
})

describe("SiteHeader", () => {
  beforeEach(() => Object.assign(location, { pathname: "/" }))

  it("pokazuje w ikonie koszyka itemCount odczytany na serwerze dla kontekstu żądania", async () => {
    const ctx: CartContext = { kind: "guest", guestToken: "token-1" }
    cart.getCartContext.mockResolvedValue(ctx)
    cart.getCart.mockResolvedValue({ id: "c", items: [], itemCount: 4, total: "0.00" as Money })

    renderWithIntl(await SiteHeader())

    const link = screen.getByRole("link", { name: "Koszyk, liczba produktów: 4" })
    expect(link.textContent).toBe("4")
    expect(cart.getCart).toHaveBeenCalledWith(ctx)
  })

  it("błąd odczytu koszyka loguje i renderuje header z koszykiem bez licznika", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {})
    const failure = new Error("db down")
    cart.getCartContext.mockResolvedValue({ kind: "guest", guestToken: "token-1" })
    cart.getCart.mockRejectedValue(failure)

    renderWithIntl(await SiteHeader())

    const link = screen.getByRole("link", { name: "Koszyk, liczba produktów: 0" })
    expect(link).toHaveAttribute("href", "/cart")
    expect(link.textContent).toBe("")
    expect(consoleError).toHaveBeenCalledWith(
      "[site-header] Nie udało się odczytać koszyka",
      failure,
    )
    consoleError.mockRestore()
  })
})
