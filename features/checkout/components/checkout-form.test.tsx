import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vitest"

import { CheckoutForm } from "./checkout-form"

describe("CheckoutForm: krok Kontakt", () => {
  it("pokazuje krok „Kontakt” z polem „E-mail” z podpowiedzią autouzupełniania email", () => {
    render(<CheckoutForm defaultEmail="" />)

    expect(screen.getByRole("heading", { name: "Kontakt" })).toBeInTheDocument()
    expect(screen.getByLabelText("E-mail")).toHaveAttribute("autocomplete", "email")
  })

  it("zaczyna od pustego e-maila dla gościa", () => {
    render(<CheckoutForm defaultEmail="" />)

    expect(screen.getByLabelText("E-mail")).toHaveValue("")
  })

  it("zaczyna od e-maila konta dla zalogowanego i pozwala go zmienić", async () => {
    const user = userEvent.setup()
    render(<CheckoutForm defaultEmail="jan@example.com" />)

    const email = screen.getByLabelText("E-mail")
    expect(email).toHaveValue("jan@example.com")

    await user.clear(email)
    await user.type(email, "anna@example.com")

    expect(email).toHaveValue("anna@example.com")
  })
})
