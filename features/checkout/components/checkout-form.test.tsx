import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vitest"

import "@/lib/validation/zod-error-map"

import type { Cart } from "@/features/cart/types"
import { toMoney } from "@/lib/money/types"

import { CheckoutForm } from "./checkout-form"

const cart: Cart = {
  id: "cart-1",
  items: [
    {
      id: "item-1",
      variantId: "variant-1",
      sku: "SKU-1",
      productName: "Klawiatura Alfa",
      productSlug: "klawiatura-alfa",
      image: null,
      attributes: { categoryType: "keyboard", layout: "TKL", switch: "Brown", color: "czarny" },
      quantity: 2,
      unitPrice: toMoney("149.00"),
      stock: 10,
      productActive: true,
      available: true,
      lineTotal: toMoney("298.00"),
    },
  ],
  itemCount: 2,
  total: toMoney("298.00"),
}

describe("CheckoutForm: krok Kontakt", () => {
  it("pokazuje krok „Kontakt” z polem „E-mail” z podpowiedzią autouzupełniania email", () => {
    render(<CheckoutForm defaultEmail="" cart={cart} />)

    expect(screen.getByRole("heading", { name: "Kontakt" })).toBeInTheDocument()
    expect(screen.getByLabelText("E-mail")).toHaveAttribute("autocomplete", "email")
  })

  it("zaczyna od pustego e-maila dla gościa", () => {
    render(<CheckoutForm defaultEmail="" cart={cart} />)

    expect(screen.getByLabelText("E-mail")).toHaveValue("")
  })

  it("zaczyna od e-maila konta dla zalogowanego i pozwala go zmienić", async () => {
    const user = userEvent.setup()
    render(<CheckoutForm defaultEmail="jan@example.com" cart={cart} />)

    const email = screen.getByLabelText("E-mail")
    expect(email).toHaveValue("jan@example.com")

    await user.clear(email)
    await user.type(email, "anna@example.com")

    expect(email).toHaveValue("anna@example.com")
  })
})

describe("CheckoutForm: przejście z Kontaktu do Adresu", () => {
  it.each([
    ["pusty", ""],
    ["niepoprawny", "nie-email"],
  ])("zostaje na Kontakcie z komunikatem pola, gdy e-mail jest %s", async (_name, value) => {
    const user = userEvent.setup()
    render(<CheckoutForm defaultEmail="" cart={cart} />)

    if (value) await user.type(screen.getByLabelText("E-mail"), value)
    await user.click(screen.getByRole("button", { name: "Dalej" }))

    expect(screen.getByText("Nieprawidłowy format")).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Kontakt" })).toBeInTheDocument()
    expect(screen.queryByRole("heading", { name: "Adres" })).not.toBeInTheDocument()
  })

  it("pokazuje krok „Adres” z polami, podpowiedziami i krajem po poprawnym e-mailu", async () => {
    const user = userEvent.setup()
    render(<CheckoutForm defaultEmail="jan@example.com" cart={cart} />)

    await user.click(screen.getByRole("button", { name: "Dalej" }))

    expect(screen.getByRole("heading", { name: "Adres" })).toBeInTheDocument()
    expect(screen.queryByLabelText("E-mail")).not.toBeInTheDocument()
    expect(screen.getByLabelText("Imię i nazwisko")).toHaveAttribute("autocomplete", "name")
    expect(screen.getByLabelText("Ulica i numer domu")).toHaveAttribute(
      "autocomplete",
      "address-line1",
    )
    expect(screen.getByLabelText("Numer mieszkania (opcjonalnie)")).toHaveAttribute(
      "autocomplete",
      "address-line2",
    )
    expect(screen.getByLabelText("Miasto")).toHaveAttribute("autocomplete", "address-level2")
    const postalCode = screen.getByLabelText("Kod pocztowy")
    expect(postalCode).toHaveAttribute("autocomplete", "postal-code")
    expect(postalCode).toHaveAttribute("inputmode", "numeric")
    expect(postalCode).toHaveAttribute("type", "text")
    expect(screen.getByText("Format: 00-000")).toBeInTheDocument()
    expect(screen.getByText("Kraj: Polska")).toBeInTheDocument()

    await user.type(postalCode, "00000")
    expect(postalCode).toHaveValue("00000")
  })
})

async function goToAddress(user: ReturnType<typeof userEvent.setup>) {
  render(<CheckoutForm defaultEmail="jan@example.com" cart={cart} />)
  await user.click(screen.getByRole("button", { name: "Dalej" }))
}

async function fillAddress(user: ReturnType<typeof userEvent.setup>, postalCode = "00-950") {
  await user.type(screen.getByLabelText("Imię i nazwisko"), "Jan Kowalski")
  await user.type(screen.getByLabelText("Ulica i numer domu"), "Prosta 1")
  await user.type(screen.getByLabelText("Miasto"), "Warszawa")
  await user.type(screen.getByLabelText("Kod pocztowy"), postalCode)
}

describe("CheckoutForm: przejście z Adresu do Podsumowania", () => {
  it("zostaje na Adresie z komunikatami pól, gdy pola adresu są puste", async () => {
    const user = userEvent.setup()
    await goToAddress(user)

    await user.click(screen.getByRole("button", { name: "Dalej" }))

    expect(screen.getByRole("heading", { name: "Adres" })).toBeInTheDocument()
    expect(screen.getAllByText("Wymagane co najmniej 2 znaków").length).toBeGreaterThan(0)
    expect(screen.queryByRole("heading", { name: "Podsumowanie" })).not.toBeInTheDocument()
  })

  it("pokazuje komunikat INVALID_POSTAL_CODE dla błędnego kodu pocztowego", async () => {
    const user = userEvent.setup()
    await goToAddress(user)
    await fillAddress(user, "00950")

    await user.click(screen.getByRole("button", { name: "Dalej" }))

    expect(screen.getByText("Podaj kod pocztowy w formacie 00-000")).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Adres" })).toBeInTheDocument()
  })

  it("pokazuje krok „Podsumowanie” po poprawnym adresie, z samym przyciskiem „Wstecz”", async () => {
    const user = userEvent.setup()
    await goToAddress(user)
    await fillAddress(user)

    await user.click(screen.getByRole("button", { name: "Dalej" }))

    expect(screen.getByRole("heading", { name: "Podsumowanie" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Wstecz" })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Dalej" })).not.toBeInTheDocument()
  })

  it("daje na kroku Adres przyciski „Wstecz” i „Dalej”, a na Kontakcie tylko „Dalej”", async () => {
    const user = userEvent.setup()
    render(<CheckoutForm defaultEmail="jan@example.com" cart={cart} />)
    expect(screen.getByRole("button", { name: "Dalej" })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Wstecz" })).not.toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Dalej" }))

    expect(screen.getByRole("button", { name: "Wstecz" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Dalej" })).toBeInTheDocument()
  })
})

describe("CheckoutForm: „Wstecz” i fokus", () => {
  it("wraca bez walidacji i zachowuje wpisane dane", async () => {
    const user = userEvent.setup()
    await goToAddress(user)
    await user.type(screen.getByLabelText("Imię i nazwisko"), "Jan Kowalski")
    await user.type(screen.getByLabelText("Kod pocztowy"), "00950")

    await user.click(screen.getByRole("button", { name: "Wstecz" }))

    expect(screen.getByRole("heading", { name: "Kontakt" })).toBeInTheDocument()
    expect(screen.queryByText("Nieprawidłowy format")).not.toBeInTheDocument()
    expect(screen.getByLabelText("E-mail")).toHaveValue("jan@example.com")

    await user.click(screen.getByRole("button", { name: "Dalej" }))

    expect(screen.getByLabelText("Imię i nazwisko")).toHaveValue("Jan Kowalski")
    expect(screen.getByLabelText("Kod pocztowy")).toHaveValue("00950")
    expect(screen.queryByText("Podaj kod pocztowy w formacie 00-000")).not.toBeInTheDocument()
  })

  it("wraca z Podsumowania do Adresu z zachowanymi danymi", async () => {
    const user = userEvent.setup()
    await goToAddress(user)
    await fillAddress(user)
    await user.click(screen.getByRole("button", { name: "Dalej" }))

    await user.click(screen.getByRole("button", { name: "Wstecz" }))

    expect(screen.getByRole("heading", { name: "Adres" })).toBeInTheDocument()
    expect(screen.getByLabelText("Miasto")).toHaveValue("Warszawa")
    expect(screen.getByLabelText("Kod pocztowy")).toHaveValue("00-950")
  })

  it("przenosi fokus na nagłówek nowego kroku po każdej zmianie kroku", async () => {
    const user = userEvent.setup()
    await goToAddress(user)
    expect(screen.getByRole("heading", { name: "Adres" })).toHaveFocus()

    await fillAddress(user)
    await user.click(screen.getByRole("button", { name: "Dalej" }))
    expect(screen.getByRole("heading", { name: "Podsumowanie" })).toHaveFocus()

    await user.click(screen.getByRole("button", { name: "Wstecz" }))
    expect(screen.getByRole("heading", { name: "Adres" })).toHaveFocus()

    await user.click(screen.getByRole("button", { name: "Wstecz" }))
    expect(screen.getByRole("heading", { name: "Kontakt" })).toHaveFocus()
  })
})

describe("CheckoutForm: pasek kroków", () => {
  it("stoi nad bieżącym krokiem i oznacza go aria-current", async () => {
    const user = userEvent.setup()
    await goToAddress(user)

    const stepBar = screen.getByRole("navigation", { name: "Kroki zamówienia" })
    const heading = screen.getByRole("heading", { name: "Adres" })
    expect(stepBar.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(within(stepBar).getByText("Adres").closest("li")).toHaveAttribute("aria-current", "step")
  })

  it("po kliknięciu ukończonego kroku pokazuje go z zachowanymi danymi i fokusem na nagłówku", async () => {
    const user = userEvent.setup()
    await goToAddress(user)
    await fillAddress(user)
    await user.click(screen.getByRole("button", { name: "Dalej" }))
    const stepBar = screen.getByRole("navigation", { name: "Kroki zamówienia" })

    await user.click(within(stepBar).getByRole("button", { name: "Adres" }))

    expect(screen.getByRole("heading", { name: "Adres" })).toHaveFocus()
    expect(screen.getByLabelText("Miasto")).toHaveValue("Warszawa")
    expect(screen.getByLabelText("Kod pocztowy")).toHaveValue("00-950")

    await user.click(within(stepBar).getByRole("button", { name: "Kontakt" }))

    expect(screen.getByRole("heading", { name: "Kontakt" })).toHaveFocus()
    expect(screen.getByLabelText("E-mail")).toHaveValue("jan@example.com")
    expect(within(stepBar).queryByRole("button", { name: "Podsumowanie" })).not.toBeInTheDocument()
  })
})

describe("CheckoutForm: pozycje i kwoty tylko na Podsumowaniu", () => {
  it("pokazuje koszyk i kwoty z wpisanymi danymi na Podsumowaniu, a nie na Kontakcie i Adresie", async () => {
    const user = userEvent.setup()
    render(<CheckoutForm defaultEmail="jan@example.com" cart={cart} />)
    expect(screen.queryByText("Klawiatura Alfa")).not.toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Dalej" }))
    expect(screen.queryByText("Klawiatura Alfa")).not.toBeInTheDocument()
    expect(screen.queryByText("Razem")).not.toBeInTheDocument()
    await fillAddress(user)

    await user.click(screen.getByRole("button", { name: "Dalej" }))

    expect(screen.getByText("Klawiatura Alfa")).toBeInTheDocument()
    expect(screen.getByText("2 × 149,00 zł")).toBeInTheDocument()
    expect(screen.getByText("Kurier: 0,00 zł")).toBeInTheDocument()
    expect(screen.getByText("Razem").nextElementSibling).toHaveTextContent("298,00 zł")
    expect(screen.getByText("jan@example.com")).toBeInTheDocument()
    expect(screen.getByText("Jan Kowalski")).toBeInTheDocument()
    expect(screen.getByText("00-950 Warszawa")).toBeInTheDocument()
    expect(screen.getByText("Polska")).toBeInTheDocument()
  })

  it("„Zmień” przy e-mailu pokazuje Kontakt, a przy adresie Adres, z zachowanymi danymi", async () => {
    const user = userEvent.setup()
    await goToAddress(user)
    await fillAddress(user)
    await user.click(screen.getByRole("button", { name: "Dalej" }))

    const [editContact, editAddress] = screen.getAllByRole("button", { name: "Zmień" })
    await user.click(editAddress!)

    expect(screen.getByRole("heading", { name: "Adres" })).toHaveFocus()
    expect(screen.getByLabelText("Imię i nazwisko")).toHaveValue("Jan Kowalski")
    expect(screen.getByLabelText("Kod pocztowy")).toHaveValue("00-950")

    await user.click(screen.getByRole("button", { name: "Dalej" }))
    await user.click(screen.getAllByRole("button", { name: "Zmień" })[0]!)

    expect(editContact).not.toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Kontakt" })).toHaveFocus()
    expect(screen.getByLabelText("E-mail")).toHaveValue("jan@example.com")
  })
})
