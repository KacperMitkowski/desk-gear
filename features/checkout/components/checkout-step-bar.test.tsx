import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { CheckoutStepBar } from "./checkout-step-bar"

describe("CheckoutStepBar", () => {
  it("pokazuje uporządkowaną listę trzech kroków z numerami i oznacza bieżący krok", () => {
    render(<CheckoutStepBar currentStep={2} onSelectStep={() => {}} />)

    const items = within(screen.getByRole("list")).getAllByRole("listitem")
    expect(items.map((item) => item.textContent)).toEqual(["1Kontakt", "2Adres", "3Podsumowanie"])
    expect(screen.getByRole("list").tagName).toBe("OL")
    expect(items[1]).toHaveAttribute("aria-current", "step")
    expect(items[0]).not.toHaveAttribute("aria-current")
    expect(items[2]).not.toHaveAttribute("aria-current")
  })

  it("daje przyciski tylko ukończonym krokom, a bieżący i przyszłe kroki są zwykłym tekstem", () => {
    render(<CheckoutStepBar currentStep={2} onSelectStep={() => {}} />)

    expect(screen.getAllByRole("button").map((button) => button.textContent)).toEqual(["1Kontakt"])
    expect(screen.getByText("Adres")).toBeInTheDocument()
    expect(screen.getByText("Podsumowanie")).toBeInTheDocument()
  })

  it("na pierwszym kroku nie ma żadnego przycisku", () => {
    render(<CheckoutStepBar currentStep={1} onSelectStep={() => {}} />)

    expect(screen.queryByRole("button")).not.toBeInTheDocument()
  })

  it("zgłasza numer klikniętego ukończonego kroku", async () => {
    const user = userEvent.setup()
    const onSelectStep = vi.fn()
    render(<CheckoutStepBar currentStep={3} onSelectStep={onSelectStep} />)

    await user.click(screen.getByRole("button", { name: "Adres" }))

    expect(onSelectStep).toHaveBeenCalledWith(2)
  })
})
