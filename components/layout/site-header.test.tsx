import { screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import type { Cart, CartContext } from "@/features/cart/types"
import type { Money } from "@/lib/money/types"
import { reportError } from "@/lib/observability/report-error"

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ refresh: vi.fn() }),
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
vi.mock("@/i18n/set-locale.action", () => ({ setLocale: vi.fn() }))

import { renderWithIntl } from "@/tests/intl"

import { SiteFooter } from "./site-footer"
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

    renderWithIntl(await SiteHeader())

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

  it("w języku en z komunikatem EN pokazuje nawigację, koszyk, przełącznik motywu i logowanie po angielsku", async () => {
    cart.getCartContext.mockResolvedValue({ kind: "guest", guestToken: "token-1" })
    cart.getCart.mockResolvedValue({ id: "c", items: [], itemCount: 2, total: "0.00" as Money })

    renderWithIntl(await SiteHeader(), {
      locale: "en",
      messages: {
        layout: {
          nav: {
            keyboards: "Keyboards",
            audio: "Audio",
            display: "Displays",
            workspace: "Workspace",
          },
          header: {
            cartWithCount: "Cart, items: {count}",
            toggleTheme: "Toggle theme",
            localeSwitcher: "Change language (current: {language})",
          },
        },
        nav: { login: "Log in" },
      },
    })

    expect(screen.getByRole("link", { name: "Keyboards" })).toBeTruthy()
    expect(screen.getByRole("link", { name: "Cart, items: 2" })).toBeTruthy()
    expect(screen.getByRole("button", { name: "Toggle theme" })).toBeTruthy()
    expect(screen.getByRole("button", { name: "Change language (current: English)" })).toBeTruthy()
    expect(screen.getByRole("link", { name: "Log in" })).toBeTruthy()
  })

  it("przycisk języka stoi w prawej grupie nagłówka bezpośrednio przed przełącznikiem motywu", async () => {
    cart.getCartContext.mockResolvedValue({ kind: "guest", guestToken: "token-1" })
    cart.getCart.mockResolvedValue({ id: "c", items: [], itemCount: 0, total: "0.00" as Money })

    const { container } = renderWithIntl(await SiteHeader())

    const group = container.querySelector("div.ml-auto")!
    const language = screen.getByRole("button", { name: "Zmień język (obecnie: polski)" })
    const theme = screen.getByRole("button", { name: "Przełącz motyw" })
    expect(group.firstElementChild).toBe(language)
    expect(language.nextElementSibling).toBe(theme)
  })
})

describe("SiteFooter", () => {
  it("w języku en z komunikatem EN pokazuje stopkę po angielsku", () => {
    renderWithIntl(<SiteFooter />, {
      locale: "en",
      messages: {
        layout: {
          footer: {
            tagline: "Desk accessories for professionals.",
            shop: "Shop",
            company: "Company",
            support: "Support",
            links: {
              keyboards: "Keyboards",
              audio: "Audio",
              displays: "Displays",
              workspace: "Workspace",
              about: "About us",
              careers: "Careers",
              blog: "Blog",
              press: "Press",
              help: "Help centre",
              shipping: "Delivery",
              returns: "Returns",
              contact: "Contact",
            },
            rights: "All rights reserved.",
          },
        },
      },
    })

    expect(screen.getByRole("heading", { name: "Support" })).toBeTruthy()
    expect(screen.getByRole("link", { name: "Help centre" })).toBeTruthy()
    expect(screen.getByText(/All rights reserved./)).toBeTruthy()
  })
})
