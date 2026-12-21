import { screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

vi.mock("@/features/auth/actions", () => ({ registerAction: vi.fn() }))
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/register",
}))
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

import { messagesEn } from "@/i18n/messages"
import { renderWithIntl } from "@/tests/intl"

import { RegisterForm } from "./register-form"

describe("RegisterForm", () => {
  it("w „en” z komunikatami EN pokazuje etykiety pól, zgodę i przycisk po angielsku", () => {
    renderWithIntl(<RegisterForm />, { locale: "en", messages: messagesEn })

    expect(screen.getByLabelText("Email address")).toHaveAttribute(
      "placeholder",
      "Enter your email address",
    )
    expect(screen.getByLabelText("Password")).toHaveAttribute("placeholder", "Create a password")
    expect(screen.getByLabelText("Repeat password")).toHaveAttribute(
      "placeholder",
      "Enter the password again",
    )
    expect(screen.getByRole("link", { name: "DeskGear Terms and Conditions" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Create account" })).toBeInTheDocument()
  })

  it("w „pl” pokazuje etykiety pól, zgodę i przycisk jak dziś", () => {
    renderWithIntl(<RegisterForm />)

    expect(screen.getByLabelText("Adres email")).toHaveAttribute(
      "placeholder",
      "Wprowadź adres email",
    )
    expect(screen.getByLabelText("Hasło")).toHaveAttribute("placeholder", "Utwórz hasło")
    expect(screen.getByLabelText("Powtórz hasło")).toHaveAttribute(
      "placeholder",
      "Wprowadź hasło ponownie",
    )
    expect(screen.getByRole("link", { name: "Regulamin DeskGear" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Utwórz konto" })).toBeInTheDocument()
  })
})
