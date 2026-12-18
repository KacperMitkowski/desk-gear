import { screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { createLocaleTranslator } from "@/i18n/translator"
import { renderWithIntl } from "@/tests/intl"

const mockUsePathname = vi.hoisted(() => vi.fn<() => string | null>())
vi.mock("next/navigation", () => ({ usePathname: mockUsePathname }))

import { AuthSwitchLink } from "./auth-switch-link"

const t = createLocaleTranslator("pl")

describe("AuthSwitchLink", () => {
  beforeEach(() => mockUsePathname.mockReset())

  it("na /login proponuje rejestrację i linkuje na /register", () => {
    mockUsePathname.mockReturnValue("/login")
    renderWithIntl(<AuthSwitchLink />)

    expect(screen.getByText(t("auth.login.noAccount"), { exact: false })).toBeInTheDocument()
    const link = screen.getByRole("link", { name: t("auth.login.createAccount") })
    expect(link).toHaveAttribute("href", "/register")
  })

  it("na /register proponuje logowanie i linkuje na /login", () => {
    mockUsePathname.mockReturnValue("/register")
    renderWithIntl(<AuthSwitchLink />)

    expect(screen.getByText(t("auth.register.haveAccount"), { exact: false })).toBeInTheDocument()
    const link = screen.getByRole("link", { name: t("auth.register.signIn") })
    expect(link).toHaveAttribute("href", "/login")
  })

  it("na /forgot-password pokazuje link Wróć do logowania na /login", () => {
    mockUsePathname.mockReturnValue("/forgot-password")
    renderWithIntl(<AuthSwitchLink />)

    const link = screen.getByRole("link", { name: "Wróć do logowania" })
    expect(link).toHaveAttribute("href", "/login")
    expect(
      screen.queryByRole("link", { name: t("auth.login.createAccount") }),
    ).not.toBeInTheDocument()
  })

  it("na /reset-password pokazuje link Wróć do logowania na /login", () => {
    mockUsePathname.mockReturnValue("/reset-password")
    renderWithIntl(<AuthSwitchLink />)

    const link = screen.getByRole("link", { name: "Wróć do logowania" })
    expect(link).toHaveAttribute("href", "/login")
    expect(
      screen.queryByRole("link", { name: t("auth.login.createAccount") }),
    ).not.toBeInTheDocument()
  })

  it("przy null pathname defaultuje do trybu login (link na /register)", () => {
    mockUsePathname.mockReturnValue(null)
    renderWithIntl(<AuthSwitchLink />)

    const link = screen.getByRole("link", { name: t("auth.login.createAccount") })
    expect(link).toHaveAttribute("href", "/register")
  })

  it("w „en” z komunikatem EN pokazuje pytanie i link po angielsku", () => {
    mockUsePathname.mockReturnValue("/login")
    renderWithIntl(<AuthSwitchLink />, {
      locale: "en",
      messages: {
        auth: { login: { noAccount: "Don't have an account?", createAccount: "Register" } },
      },
    })

    expect(screen.getByText("Don't have an account?", { exact: false })).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Register" })).toHaveAttribute("href", "/register")
  })
})
