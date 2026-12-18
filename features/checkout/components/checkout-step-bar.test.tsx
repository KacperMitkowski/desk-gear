import { screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { messagesEn } from "@/i18n/messages"
import { renderWithIntl } from "@/tests/intl"

import { CheckoutStepBar } from "./checkout-step-bar"

describe("CheckoutStepBar", () => {
  it("w języku en z komunikatem EN pokazuje nazwy kroków i etykietę nawigacji po angielsku", () => {
    renderWithIntl(<CheckoutStepBar currentStep={2} onSelectStep={() => {}} />, {
      locale: "en",
      messages: messagesEn,
    })

    expect(screen.getByRole("navigation", { name: "Checkout steps" })).toBeInTheDocument()
    const items = within(screen.getByRole("list")).getAllByRole("listitem")
    expect(items.map((item) => item.textContent)).toEqual(["1Contact", "2Address", "3Summary"])
  })

  it("pokazuje uporządkowaną listę trzech kroków z numerami i oznacza bieżący krok", () => {
    renderWithIntl(<CheckoutStepBar currentStep={2} onSelectStep={() => {}} />)

    const items = within(screen.getByRole("list")).getAllByRole("listitem")
    expect(items.map((item) => item.textContent)).toEqual(["1Kontakt", "2Adres", "3Podsumowanie"])
    expect(screen.getByRole("list").tagName).toBe("OL")
    expect(items[1]).toHaveAttribute("aria-current", "step")
    expect(items[0]).not.toHaveAttribute("aria-current")
    expect(items[2]).not.toHaveAttribute("aria-current")
  })

  it("daje przyciski tylko ukończonym krokom, a bieżący i przyszłe kroki są zwykłym tekstem", () => {
    renderWithIntl(<CheckoutStepBar currentStep={2} onSelectStep={() => {}} />)

    expect(screen.getAllByRole("button").map((button) => button.textContent)).toEqual(["1Kontakt"])
    expect(screen.getByText("Adres")).toBeInTheDocument()
    expect(screen.getByText("Podsumowanie")).toBeInTheDocument()
  })

  it("na pierwszym kroku nie ma żadnego przycisku", () => {
    renderWithIntl(<CheckoutStepBar currentStep={1} onSelectStep={() => {}} />)

    expect(screen.queryByRole("button")).not.toBeInTheDocument()
  })

  it("zgłasza numer klikniętego ukończonego kroku", async () => {
    const user = userEvent.setup()
    const onSelectStep = vi.fn()
    renderWithIntl(<CheckoutStepBar currentStep={3} onSelectStep={onSelectStep} />)

    await user.click(screen.getByRole("button", { name: "Adres" }))

    expect(onSelectStep).toHaveBeenCalledWith(2)
  })
})
