import { screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { createLocaleTranslator } from "@/i18n/translator"
import { renderWithIntl } from "@/tests/intl"

// Mock next/navigation per test — usePathname jest jedynym hookiem którego komponent używa,
// sterujemy nim po wartości stringa zamiast routera.
const mockUsePathname = vi.hoisted(() => vi.fn<() => string | null>())
vi.mock("next/navigation", () => ({ usePathname: mockUsePathname }))

import { AuthHeader } from "./auth-header"

const t = createLocaleTranslator("pl")

describe("AuthHeader", () => {
  beforeEach(() => mockUsePathname.mockReset())

  it("na /login pokazuje subtitle logowania", () => {
    mockUsePathname.mockReturnValue("/login")
    renderWithIntl(<AuthHeader />)

    expect(screen.getByText(t("auth.login.subtitle"))).toBeInTheDocument()
    expect(screen.queryByText(t("auth.register.subtitle"))).not.toBeInTheDocument()
  })

  it("na /register pokazuje subtitle rejestracji", () => {
    mockUsePathname.mockReturnValue("/register")
    renderWithIntl(<AuthHeader />)

    expect(screen.getByText(t("auth.register.subtitle"))).toBeInTheDocument()
    expect(screen.queryByText(t("auth.login.subtitle"))).not.toBeInTheDocument()
  })

  it("przy null/nieznanym pathname defaultuje do login (bezpieczna gałąź)", () => {
    mockUsePathname.mockReturnValue(null)
    renderWithIntl(<AuthHeader />)

    expect(screen.getByText(t("auth.login.subtitle"))).toBeInTheDocument()
  })

  it("na /forgot-password pokazuje własny subtitle zamiast logowania", () => {
    mockUsePathname.mockReturnValue("/forgot-password")
    renderWithIntl(<AuthHeader />)

    expect(screen.getByText("Nie pamiętasz hasła? Wyślemy Ci link do zmiany")).toBeInTheDocument()
    expect(screen.queryByText(t("auth.login.subtitle"))).not.toBeInTheDocument()
  })

  it("na /reset-password pokazuje subtitle ustawienia nowego hasła zamiast logowania", () => {
    mockUsePathname.mockReturnValue("/reset-password")
    renderWithIntl(<AuthHeader />)

    expect(screen.getByText("Ustaw nowe hasło do swojego konta")).toBeInTheDocument()
    expect(screen.queryByText(t("auth.login.subtitle"))).not.toBeInTheDocument()
  })

  it("logo DESKGEAR zawsze linkuje na /", () => {
    mockUsePathname.mockReturnValue("/login")
    renderWithIntl(<AuthHeader />)

    const link = screen.getByRole("link", { name: /DESKGEAR/i })
    expect(link).toHaveAttribute("href", "/")
  })

  it("w „en” z komunikatem EN pokazuje subtitle po angielsku", () => {
    mockUsePathname.mockReturnValue("/login")
    renderWithIntl(<AuthHeader />, {
      locale: "en",
      messages: { auth: { login: { subtitle: "Sign in to continue shopping" } } },
    })

    expect(screen.getByText("Sign in to continue shopping")).toBeInTheDocument()
  })
})
