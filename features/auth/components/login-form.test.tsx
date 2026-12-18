import { screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

vi.mock("@/features/auth/actions", () => ({ loginAction: vi.fn() }))
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/login",
}))
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

import { messagesEn } from "@/i18n/messages"
import { renderWithIntl } from "@/tests/intl"

import { LoginForm } from "./login-form"

describe("LoginForm", () => {
  it("w „en” z komunikatami EN pokazuje etykiety pól, przycisk i separator OAuth po angielsku", () => {
    renderWithIntl(<LoginForm />, { locale: "en", messages: messagesEn })

    expect(screen.getByLabelText("Email address")).toHaveAttribute(
      "placeholder",
      "Enter your email address",
    )
    expect(screen.getByLabelText("Password")).toHaveAttribute("placeholder", "Enter your password")
    expect(screen.getByRole("link", { name: "Forgot your password?" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Sign in" })).toBeInTheDocument()
    expect(screen.getByText("or continue with")).toBeInTheDocument()
  })

  it("w „pl” pokazuje etykiety pól, przycisk i separator OAuth jak dziś", () => {
    renderWithIntl(<LoginForm />)

    expect(screen.getByLabelText("Adres email")).toHaveAttribute(
      "placeholder",
      "Wprowadź adres email",
    )
    expect(screen.getByLabelText("Hasło")).toHaveAttribute("placeholder", "Wprowadź hasło")
    expect(screen.getByRole("link", { name: "Przypomnij hasło" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Zaloguj się" })).toBeInTheDocument()
    expect(screen.getByText("lub kontynuuj z")).toBeInTheDocument()
  })
})
