import { screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import "@/lib/validation/zod-error-map"

const mocks = vi.hoisted(() => ({
  assign: vi.fn(),
  placeOrderAction: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}))
vi.mock("@/features/orders/actions/place-order.action", () => ({
  placeOrderAction: mocks.placeOrderAction,
}))
vi.mock("sonner", () => ({ toast: { success: mocks.toastSuccess, error: mocks.toastError } }))

import type { Cart } from "@/features/cart/types"
import { placeOrderSchema } from "@/features/orders/schemas"
import { messagesEn } from "@/i18n/messages"
import { toMoney } from "@/lib/money/types"
import { renderWithIntl } from "@/tests/intl"

import { CheckoutForm } from "./checkout-form"

const STRIPE_URL = "https://checkout.stripe.com/c/pay/cs_test_1"

// jsdom nie nawiguje: pełną nawigację (window.location.assign) podmieniamy na mock.
beforeEach(() => {
  vi.stubGlobal("location", { assign: mocks.assign })
})
afterEach(() => {
  vi.unstubAllGlobals()
})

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
  it("w języku en z komunikatem EN pokazuje krok, etykietę i przycisk po angielsku", () => {
    renderWithIntl(<CheckoutForm defaultEmail="" cart={cart} />, {
      locale: "en",
      messages: messagesEn,
    })

    expect(screen.getByRole("heading", { name: "Contact" })).toBeInTheDocument()
    expect(screen.getByLabelText("Email")).toHaveAttribute("autocomplete", "email")
    expect(screen.getByRole("button", { name: "Next" })).toBeInTheDocument()
  })

  it("pokazuje krok „Kontakt” z polem „E-mail” z podpowiedzią autouzupełniania email", () => {
    renderWithIntl(<CheckoutForm defaultEmail="" cart={cart} />)

    expect(screen.getByRole("heading", { name: "Kontakt" })).toBeInTheDocument()
    expect(screen.getByLabelText("E-mail")).toHaveAttribute("autocomplete", "email")
  })

  it("zaczyna od pustego e-maila dla gościa", () => {
    renderWithIntl(<CheckoutForm defaultEmail="" cart={cart} />)

    expect(screen.getByLabelText("E-mail")).toHaveValue("")
  })

  it("zaczyna od e-maila konta dla zalogowanego i pozwala go zmienić", async () => {
    const user = userEvent.setup()
    renderWithIntl(<CheckoutForm defaultEmail="jan@example.com" cart={cart} />)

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
    renderWithIntl(<CheckoutForm defaultEmail="" cart={cart} />)

    if (value) await user.type(screen.getByLabelText("E-mail"), value)
    await user.click(screen.getByRole("button", { name: "Dalej" }))

    expect(screen.getByText("Nieprawidłowy format")).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Kontakt" })).toBeInTheDocument()
    expect(screen.queryByRole("heading", { name: "Adres" })).not.toBeInTheDocument()
  })

  it("pokazuje krok „Adres” z polami, podpowiedziami i krajem po poprawnym e-mailu", async () => {
    const user = userEvent.setup()
    renderWithIntl(<CheckoutForm defaultEmail="jan@example.com" cart={cart} />)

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
  renderWithIntl(<CheckoutForm defaultEmail="jan@example.com" cart={cart} />)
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
    await fillAddress(user, "0095")

    await user.click(screen.getByRole("button", { name: "Dalej" }))

    expect(screen.getByText("Podaj kod pocztowy w formacie 00-000")).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Adres" })).toBeInTheDocument()
  })

  it("przyjmuje kod pocztowy bez myślnika i pokazuje go na Podsumowaniu jako 00-000", async () => {
    const user = userEvent.setup()
    await goToAddress(user)
    await fillAddress(user, "00950")

    await user.click(screen.getByRole("button", { name: "Dalej" }))

    expect(await screen.findByRole("heading", { name: "Podsumowanie" })).toBeInTheDocument()
    expect(screen.getByText(/00-950/)).toBeInTheDocument()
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
    renderWithIntl(<CheckoutForm defaultEmail="jan@example.com" cart={cart} />)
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
    renderWithIntl(<CheckoutForm defaultEmail="jan@example.com" cart={cart} />)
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

async function goToSummary(user: ReturnType<typeof userEvent.setup>) {
  await goToAddress(user)
  await fillAddress(user)
  await user.click(screen.getByRole("button", { name: "Dalej" }))
}

describe("CheckoutForm: złożenie zamówienia", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("wysyła cały formularz do akcji i przechodzi pełną nawigacją na URL Stripe Checkout bez toastu", async () => {
    mocks.placeOrderAction.mockResolvedValue({
      status: "success",
      data: STRIPE_URL,
    })
    const user = userEvent.setup()
    await goToSummary(user)

    await user.click(screen.getByRole("button", { name: "Zamawiam i płacę" }))

    expect(mocks.placeOrderAction).toHaveBeenCalledWith({
      email: "jan@example.com",
      shippingAddress: {
        fullName: "Jan Kowalski",
        line1: "Prosta 1",
        line2: "",
        city: "Warszawa",
        postalCode: "00-950",
      },
    })
    expect(mocks.assign).toHaveBeenCalledWith(STRIPE_URL)
    expect(mocks.toastSuccess).not.toHaveBeenCalled()
    expect(mocks.toastError).not.toHaveBeenCalled()
  })

  it("blokuje przycisk na czas wysyłania", async () => {
    let resolve!: (value: unknown) => void
    mocks.placeOrderAction.mockReturnValue(new Promise((r) => (resolve = r)))
    const user = userEvent.setup()
    await goToSummary(user)

    await user.click(screen.getByRole("button", { name: "Zamawiam i płacę" }))

    expect(screen.getByRole("button", { name: "Składanie zamówienia…" })).toBeDisabled()
    resolve({ status: "success", data: STRIPE_URL })
  })

  it("po sukcesie zostawia przycisk zablokowany do końca nawigacji", async () => {
    mocks.placeOrderAction.mockResolvedValue({ status: "success", data: STRIPE_URL })
    const user = userEvent.setup()
    await goToSummary(user)

    await user.click(screen.getByRole("button", { name: "Zamawiam i płacę" }))

    await vi.waitFor(() => expect(mocks.assign).toHaveBeenCalledWith(STRIPE_URL))
    expect(screen.getByRole("button", { name: "Składanie zamówienia…" })).toBeDisabled()
  })

  it.each([
    ["CART_EMPTY", { type: "business", message: "errors.CART_EMPTY" }, "Twój koszyk jest pusty"],
    [
      "ORDER_ITEM_UNAVAILABLE",
      {
        type: "business",
        message: "errors.ORDER_ITEM_UNAVAILABLE",
        params: { productName: "Klawiatura Alfa", available: 1, requested: 2 },
      },
      "Produkt Klawiatura Alfa jest niedostępny w zamówionej ilości (dostępne: 1 szt., w koszyku: 2)",
    ],
  ])(
    "przy błędzie biznesowym %s pokazuje komunikat i link do koszyka z zachowanymi danymi",
    async (_code, error, message) => {
      mocks.placeOrderAction.mockResolvedValue({ status: "error", error })
      const user = userEvent.setup()
      await goToSummary(user)

      await user.click(screen.getByRole("button", { name: "Zamawiam i płacę" }))

      expect(await screen.findByText(message)).toBeInTheDocument()
      expect(screen.getByRole("link", { name: "Wróć do koszyka" })).toHaveAttribute("href", "/cart")
      expect(screen.getByRole("heading", { name: "Podsumowanie" })).toBeInTheDocument()
      expect(screen.getByRole("button", { name: "Zamawiam i płacę" })).toBeEnabled()
      expect(mocks.assign).not.toHaveBeenCalled()
      expect(mocks.toastError).not.toHaveBeenCalled()
      await user.click(screen.getByRole("button", { name: "Wstecz" }))
      expect(screen.getByLabelText("Miasto")).toHaveValue("Warszawa")
    },
  )

  it("ustawia komunikat serwera na polu o pełnej ścieżce i wraca na jego krok", async () => {
    mocks.placeOrderAction.mockResolvedValue({
      status: "error",
      error: {
        type: "validation",
        message: "errors.validation.failed",
        fieldErrors: [
          {
            code: "too_small",
            message: JSON.stringify({ code: "too_small", params: { minimum: 2 } }),
            path: ["shippingAddress", "city"],
          },
        ],
      },
    })
    const user = userEvent.setup()
    await goToSummary(user)

    await user.click(screen.getByRole("button", { name: "Zamawiam i płacę" }))

    expect(await screen.findByRole("heading", { name: "Adres" })).toHaveFocus()
    expect(screen.getByLabelText("Miasto")).toHaveAttribute("aria-invalid", "true")
    expect(screen.getByLabelText("Kod pocztowy")).toHaveAttribute("aria-invalid", "false")
    expect(screen.getByLabelText("Miasto")).toHaveValue("Warszawa")
  })

  it("przy błędach w e-mailu i adresie wraca do najwcześniejszego kroku, Kontaktu", async () => {
    const message = JSON.stringify({ code: "too_small", params: { minimum: 2 } })
    mocks.placeOrderAction.mockResolvedValue({
      status: "error",
      error: {
        type: "validation",
        message: "errors.validation.failed",
        fieldErrors: [
          { code: "too_small", message, path: ["shippingAddress", "city"] },
          { code: "too_small", message, path: ["email"] },
        ],
      },
    })
    const user = userEvent.setup()
    await goToSummary(user)

    await user.click(screen.getByRole("button", { name: "Zamawiam i płacę" }))

    expect(await screen.findByRole("heading", { name: "Kontakt" })).toBeInTheDocument()
    expect(screen.getByLabelText("E-mail")).toHaveAttribute("aria-invalid", "true")
  })

  it("przy błędzie technicznym pokazuje toast z ID błędu i zachowuje dane", async () => {
    mocks.placeOrderAction.mockResolvedValue({
      status: "error",
      error: { type: "server", message: "errors.unexpected", traceId: "trace-123" },
    })
    const user = userEvent.setup()
    await goToSummary(user)

    await user.click(screen.getByRole("button", { name: "Zamawiam i płacę" }))

    await vi.waitFor(() =>
      expect(mocks.toastError).toHaveBeenCalledWith("Coś poszło nie tak. Spróbuj ponownie.", {
        description: "ID błędu: trace-123",
      }),
    )
    expect(mocks.assign).not.toHaveBeenCalled()
    expect(screen.getByRole("heading", { name: "Podsumowanie" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Zamawiam i płacę" })).toBeEnabled()
    expect(screen.queryByRole("link", { name: "Wróć do koszyka" })).not.toBeInTheDocument()
  })

  it("gdy akcja odrzuca obietnicę (np. zerwane połączenie), pokazuje toast błędu i odblokowuje przycisk", async () => {
    mocks.placeOrderAction.mockRejectedValue(new Error("Failed to fetch"))
    const user = userEvent.setup()
    await goToSummary(user)

    await user.click(screen.getByRole("button", { name: "Zamawiam i płacę" }))

    await vi.waitFor(() =>
      expect(mocks.toastError).toHaveBeenCalledWith("Coś poszło nie tak. Spróbuj ponownie."),
    )
    expect(mocks.assign).not.toHaveBeenCalled()
    expect(screen.getByRole("heading", { name: "Podsumowanie" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Zamawiam i płacę" })).toBeEnabled()
  })
})

describe("CheckoutForm: faktura na firmę na kroku Adres", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("pokazuje odznaczone pole „Chcę fakturę na firmę” pod krajem, a jego zaznaczenie pokazuje i ukrywa pola firmy", async () => {
    const user = userEvent.setup()
    await goToAddress(user)

    const checkbox = screen.getByRole("checkbox", { name: "Chcę fakturę na firmę" })
    expect(checkbox).not.toBeChecked()
    expect(
      screen.getByText("Kraj: Polska").compareDocumentPosition(checkbox) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(screen.queryByLabelText("Nazwa firmy")).not.toBeInTheDocument()
    expect(screen.queryByLabelText("NIP")).not.toBeInTheDocument()

    await user.click(checkbox)

    expect(screen.getByLabelText("Nazwa firmy")).toBeInTheDocument()
    expect(screen.getByLabelText("NIP")).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Adres" })).toBeInTheDocument()

    await user.click(checkbox)

    expect(screen.queryByLabelText("Nazwa firmy")).not.toBeInTheDocument()
    expect(screen.queryByLabelText("NIP")).not.toBeInTheDocument()
  })

  it("z zaznaczoną fakturą zostaje na Adresie z komunikatami pól dla pustej nazwy firmy i NIP „123”", async () => {
    const user = userEvent.setup()
    await goToAddress(user)
    await fillAddress(user)
    await user.click(screen.getByRole("checkbox", { name: "Chcę fakturę na firmę" }))
    await user.type(screen.getByLabelText("NIP"), "123")

    await user.click(screen.getByRole("button", { name: "Dalej" }))

    expect(screen.getByRole("heading", { name: "Adres" })).toBeInTheDocument()
    expect(screen.getByText("Wymagane co najmniej 2 znaków")).toBeInTheDocument()
    expect(screen.getByText("NIP musi mieć 10 cyfr")).toBeInTheDocument()
    expect(screen.queryByRole("heading", { name: "Podsumowanie" })).not.toBeInTheDocument()
  })

  it("z zaznaczoną fakturą i poprawnymi wartościami przechodzi do Podsumowania", async () => {
    const user = userEvent.setup()
    await goToAddress(user)
    await fillAddress(user)
    await user.click(screen.getByRole("checkbox", { name: "Chcę fakturę na firmę" }))
    await user.type(screen.getByLabelText("Nazwa firmy"), "Acme Sp. z o.o.")
    await user.type(screen.getByLabelText("NIP"), "123-456-32-18")

    await user.click(screen.getByRole("button", { name: "Dalej" }))

    expect(await screen.findByRole("heading", { name: "Podsumowanie" })).toBeInTheDocument()
  })

  it("po odznaczeniu i ponownym zaznaczeniu pokazuje te same wartości", async () => {
    const user = userEvent.setup()
    await goToAddress(user)
    const checkbox = screen.getByRole("checkbox", { name: "Chcę fakturę na firmę" })
    await user.click(checkbox)
    await user.type(screen.getByLabelText("Nazwa firmy"), "Acme Sp. z o.o.")
    await user.type(screen.getByLabelText("NIP"), "123-456-32-18")

    await user.click(checkbox)
    await user.click(checkbox)

    expect(screen.getByLabelText("Nazwa firmy")).toHaveValue("Acme Sp. z o.o.")
    expect(screen.getByLabelText("NIP")).toHaveValue("123-456-32-18")
  })

  it("po odznaczeniu pomija niepoprawne wartości faktury i wysyła zamówienie bez danych faktury", async () => {
    mocks.placeOrderAction.mockResolvedValue({
      status: "success",
      data: STRIPE_URL,
    })
    const user = userEvent.setup()
    await goToAddress(user)
    await fillAddress(user)
    const checkbox = screen.getByRole("checkbox", { name: "Chcę fakturę na firmę" })
    await user.click(checkbox)
    await user.type(screen.getByLabelText("NIP"), "123")
    await user.click(checkbox)

    await user.click(screen.getByRole("button", { name: "Dalej" }))
    await user.click(await screen.findByRole("button", { name: "Zamawiam i płacę" }))

    expect(mocks.placeOrderAction).toHaveBeenCalledTimes(1)
    const sent = mocks.placeOrderAction.mock.calls[0]![0]
    expect(sent).not.toHaveProperty("invoiceRequired")
    expect(sent).not.toHaveProperty("vatId")
    expect(sent).not.toHaveProperty("billingAddress")
  })

  it("z zaznaczoną fakturą wysyła do akcji opcję faktury, nazwę firmy i NIP", async () => {
    mocks.placeOrderAction.mockResolvedValue({
      status: "success",
      data: STRIPE_URL,
    })
    const user = userEvent.setup()
    await goToAddress(user)
    await fillAddress(user)
    await user.click(screen.getByRole("checkbox", { name: "Chcę fakturę na firmę" }))
    await user.type(screen.getByLabelText("Nazwa firmy"), "Acme Sp. z o.o.")
    await user.type(screen.getByLabelText("NIP"), "123-456-32-18")
    await user.click(screen.getByRole("button", { name: "Dalej" }))

    await user.click(await screen.findByRole("button", { name: "Zamawiam i płacę" }))

    // Akcja parsuje wysłane dane tym samym schematem (R12): muszą przez niego przejść.
    const sent = mocks.placeOrderAction.mock.calls[0]![0]
    expect(placeOrderSchema.parse(sent)).toEqual({
      email: "jan@example.com",
      shippingAddress: {
        fullName: "Jan Kowalski",
        line1: "Prosta 1",
        city: "Warszawa",
        postalCode: "00-950",
      },
      invoiceRequired: true,
      vatId: "1234563218",
      billingAddress: {
        fullName: "Acme Sp. z o.o.",
        line1: "Prosta 1",
        city: "Warszawa",
        postalCode: "00-950",
      },
    })
  })
})

describe("CheckoutForm: adres do faktury na kroku Adres", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  const SAME_LABEL = "Adres do faktury taki sam jak adres dostawy"

  async function openInvoice(user: ReturnType<typeof userEvent.setup>) {
    await goToAddress(user)
    await fillAddress(user)
    await user.click(screen.getByRole("checkbox", { name: "Chcę fakturę na firmę" }))
    await user.type(screen.getByLabelText("Nazwa firmy"), "Acme Sp. z o.o.")
    await user.type(screen.getByLabelText("NIP"), "123-456-32-18")
  }

  function invoiceGroup() {
    return within(screen.getByRole("group", { name: "Adres do faktury" }))
  }

  it("pokazuje zaznaczone „taki sam” pod nazwą firmy i NIP, a po odznaczeniu pola adresu z krajem", async () => {
    const user = userEvent.setup()
    await goToAddress(user)
    expect(screen.queryByRole("checkbox", { name: SAME_LABEL })).not.toBeInTheDocument()

    await user.click(screen.getByRole("checkbox", { name: "Chcę fakturę na firmę" }))

    const same = screen.getByRole("checkbox", { name: SAME_LABEL })
    expect(same).toBeChecked()
    expect(
      screen.getByLabelText("NIP").compareDocumentPosition(same) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(screen.queryByRole("group", { name: "Adres do faktury" })).not.toBeInTheDocument()

    await user.click(same)

    const group = invoiceGroup()
    expect(group.getByLabelText("Ulica i numer domu")).toBeInTheDocument()
    expect(group.getByLabelText("Numer mieszkania (opcjonalnie)")).toBeInTheDocument()
    expect(group.getByLabelText("Kod pocztowy")).toBeInTheDocument()
    expect(group.getByText("Format: 00-000")).toBeInTheDocument()
    expect(group.getByLabelText("Miasto")).toBeInTheDocument()
    expect(group.getByText("Kraj: Polska")).toBeInTheDocument()
    expect(group.queryByRole("textbox", { name: "Kraj: Polska" })).not.toBeInTheDocument()
  })

  it("zostaje na Adresie z komunikatami pól, gdy pola adresu faktury są puste lub błędne", async () => {
    const user = userEvent.setup()
    await openInvoice(user)
    await user.click(screen.getByRole("checkbox", { name: SAME_LABEL }))
    await user.type(invoiceGroup().getByLabelText("Kod pocztowy"), "0095")

    await user.click(screen.getByRole("button", { name: "Dalej" }))

    expect(screen.getByRole("heading", { name: "Adres" })).toBeInTheDocument()
    expect(invoiceGroup().getByText("Podaj kod pocztowy w formacie 00-000")).toBeInTheDocument()
    expect(invoiceGroup().getAllByText("Wymagane co najmniej 2 znaków").length).toBeGreaterThan(0)
    expect(screen.queryByRole("heading", { name: "Podsumowanie" })).not.toBeInTheDocument()
  })

  it("z poprawnym adresem faktury przechodzi do Podsumowania i wysyła go z kodem pięciocyfrowym jako NN-NNN", async () => {
    mocks.placeOrderAction.mockResolvedValue({
      status: "success",
      data: STRIPE_URL,
    })
    const user = userEvent.setup()
    await openInvoice(user)
    await user.click(screen.getByRole("checkbox", { name: SAME_LABEL }))
    const group = invoiceGroup()
    await user.type(group.getByLabelText("Ulica i numer domu"), "Firmowa 5")
    await user.type(group.getByLabelText("Kod pocztowy"), "30001")
    await user.type(group.getByLabelText("Miasto"), "Kraków")

    await user.click(screen.getByRole("button", { name: "Dalej" }))
    await user.click(await screen.findByRole("button", { name: "Zamawiam i płacę" }))

    const sent = mocks.placeOrderAction.mock.calls[0]![0]
    expect(placeOrderSchema.parse(sent)).toMatchObject({
      invoiceRequired: true,
      billingAddress: {
        fullName: "Acme Sp. z o.o.",
        line1: "Firmowa 5",
        city: "Kraków",
        postalCode: "30-001",
      },
    })
  })

  it("z zaznaczonym „taki sam” pomija niepoprawne ukryte pola faktury i zachowuje je po ponownym odznaczeniu", async () => {
    const user = userEvent.setup()
    await openInvoice(user)
    const same = screen.getByRole("checkbox", { name: SAME_LABEL })
    await user.click(same)
    await user.type(invoiceGroup().getByLabelText("Kod pocztowy"), "0095")
    await user.click(same)

    await user.click(screen.getByRole("button", { name: "Dalej" }))

    expect(await screen.findByRole("heading", { name: "Podsumowanie" })).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Wstecz" }))
    await user.click(screen.getByRole("checkbox", { name: SAME_LABEL }))

    expect(invoiceGroup().getByLabelText("Kod pocztowy")).toHaveValue("0095")
  })
})

describe("CheckoutForm: błędy serwera na polach faktury", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  const SAME_LABEL = "Adres do faktury taki sam jak adres dostawy"

  async function fillInvoice(user: ReturnType<typeof userEvent.setup>) {
    await goToAddress(user)
    await fillAddress(user)
    await user.click(screen.getByRole("checkbox", { name: "Chcę fakturę na firmę" }))
    await user.type(screen.getByLabelText("Nazwa firmy"), "Acme Sp. z o.o.")
    await user.type(screen.getByLabelText("NIP"), "123-456-32-18")
  }

  function validationError(path: string[], code: string) {
    return {
      status: "error",
      error: {
        type: "validation",
        message: "errors.validation.failed",
        fieldErrors: [{ code: "custom", message: JSON.stringify({ code }), path }],
      },
    }
  }

  it("wraca z Podsumowania na Adres z komunikatem przy NIP i bez błędu biznesowego", async () => {
    mocks.placeOrderAction.mockResolvedValue(validationError(["vatId"], "INVALID_NIP"))
    const user = userEvent.setup()
    await fillInvoice(user)
    await user.click(screen.getByRole("button", { name: "Dalej" }))

    await user.click(await screen.findByRole("button", { name: "Zamawiam i płacę" }))

    expect(await screen.findByRole("heading", { name: "Adres" })).toHaveFocus()
    expect(screen.getByLabelText("NIP")).toHaveAttribute("aria-invalid", "true")
    expect(screen.getByText("Nieprawidłowy NIP")).toBeInTheDocument()
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
    expect(screen.queryByRole("link", { name: "Wróć do koszyka" })).not.toBeInTheDocument()
    expect(mocks.toastError).not.toHaveBeenCalled()
  })

  it("pokazuje błąd pola adresu faktury na Adresie przy odznaczonym „taki sam”", async () => {
    mocks.placeOrderAction.mockResolvedValue(
      validationError(["billingAddress", "postalCode"], "INVALID_POSTAL_CODE"),
    )
    const user = userEvent.setup()
    await fillInvoice(user)
    await user.click(screen.getByRole("checkbox", { name: SAME_LABEL }))
    const group = within(screen.getByRole("group", { name: "Adres do faktury" }))
    await user.type(group.getByLabelText("Ulica i numer domu"), "Firmowa 5")
    await user.type(group.getByLabelText("Kod pocztowy"), "30-001")
    await user.type(group.getByLabelText("Miasto"), "Kraków")
    await user.click(screen.getByRole("button", { name: "Dalej" }))

    await user.click(await screen.findByRole("button", { name: "Zamawiam i płacę" }))

    expect(await screen.findByRole("heading", { name: "Adres" })).toBeInTheDocument()
    expect(screen.getByRole("checkbox", { name: SAME_LABEL })).not.toBeChecked()
    const invoiceGroup = within(screen.getByRole("group", { name: "Adres do faktury" }))
    expect(invoiceGroup.getByLabelText("Kod pocztowy")).toHaveAttribute("aria-invalid", "true")
    expect(invoiceGroup.getByText("Podaj kod pocztowy w formacie 00-000")).toBeInTheDocument()
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
  })
})

describe("CheckoutForm: blok „Faktura” na Podsumowaniu", () => {
  const SAME_LABEL = "Adres do faktury taki sam jak adres dostawy"
  const INVOICE_CHECKBOX = "Chcę fakturę na firmę"

  async function checkInvoice(user: ReturnType<typeof userEvent.setup>, vatId: string) {
    await user.click(screen.getByRole("checkbox", { name: INVOICE_CHECKBOX }))
    await user.type(screen.getByLabelText("Nazwa firmy"), "Acme Sp. z o.o.")
    await user.type(screen.getByLabelText("NIP"), vatId)
  }

  async function fillInvoiceAddress(user: ReturnType<typeof userEvent.setup>, postalCode: string) {
    const group = within(screen.getByRole("group", { name: "Adres do faktury" }))
    await user.type(group.getByLabelText("Ulica i numer domu"), "Firmowa 5")
    await user.type(group.getByLabelText("Numer mieszkania (opcjonalnie)"), "lok. 9")
    await user.type(group.getByLabelText("Kod pocztowy"), postalCode)
    await user.type(group.getByLabelText("Miasto"), "Kraków")
  }

  function invoiceBlock() {
    return screen.getByRole("region", { name: "Faktura" })
  }

  it("pokazuje NIP bez spacji, myślników i prefiksu PL, a po „Zmień” wraca na Adres z NIP-em tak, jak wpisano", async () => {
    const user = userEvent.setup()
    await goToAddress(user)
    await fillAddress(user)
    await checkInvoice(user, "pl 123-456-32-18")

    await user.click(screen.getByRole("button", { name: "Dalej" }))

    expect(await screen.findByRole("heading", { name: "Podsumowanie" })).toBeInTheDocument()
    expect(within(invoiceBlock()).getByText("Acme Sp. z o.o.")).toBeInTheDocument()
    expect(within(invoiceBlock()).getByText("NIP: 1234563218")).toBeInTheDocument()

    await user.click(within(invoiceBlock()).getByRole("button", { name: "Zmień" }))

    expect(screen.getByRole("heading", { name: "Adres" })).toHaveFocus()
    expect(screen.getByLabelText("NIP")).toHaveValue("pl 123-456-32-18")
  })

  it("pokazuje kod pocztowy faktury wpisany bez myślnika jako NN-NNN, a pole zachowuje wpisaną wartość", async () => {
    const user = userEvent.setup()
    await goToAddress(user)
    await fillAddress(user, "01-100")
    await checkInvoice(user, "123-456-32-18")
    await user.click(screen.getByRole("checkbox", { name: SAME_LABEL }))
    await fillInvoiceAddress(user, "00950")

    await user.click(screen.getByRole("button", { name: "Dalej" }))

    expect(await screen.findByRole("heading", { name: "Podsumowanie" })).toBeInTheDocument()
    expect(within(invoiceBlock()).getByText("Firmowa 5")).toBeInTheDocument()
    expect(within(invoiceBlock()).getByText("lok. 9")).toBeInTheDocument()
    expect(within(invoiceBlock()).getByText("00-950 Kraków")).toBeInTheDocument()
    expect(within(invoiceBlock()).getByText("Polska")).toBeInTheDocument()

    await user.click(within(invoiceBlock()).getByRole("button", { name: "Zmień" }))

    expect(
      within(screen.getByRole("group", { name: "Adres do faktury" })).getByLabelText(
        "Kod pocztowy",
      ),
    ).toHaveValue("00950")
  })

  it("z zaznaczonym „taki sam” bierze adres faktury z adresu dostawy, mimo innych wartości w ukrytych polach", async () => {
    const user = userEvent.setup()
    await goToAddress(user)
    await fillAddress(user, "01-100")
    await checkInvoice(user, "123-456-32-18")
    const same = screen.getByRole("checkbox", { name: SAME_LABEL })
    await user.click(same)
    await fillInvoiceAddress(user, "30001")
    await user.click(same)

    await user.click(screen.getByRole("button", { name: "Dalej" }))

    expect(await screen.findByRole("heading", { name: "Podsumowanie" })).toBeInTheDocument()
    expect(within(invoiceBlock()).getByText("Prosta 1")).toBeInTheDocument()
    expect(within(invoiceBlock()).getByText("01-100 Warszawa")).toBeInTheDocument()
    expect(within(invoiceBlock()).queryByText("Firmowa 5")).not.toBeInTheDocument()
    expect(within(invoiceBlock()).queryByText("lok. 9")).not.toBeInTheDocument()
    expect(within(invoiceBlock()).queryByText(/Kraków/)).not.toBeInTheDocument()
  })

  it("bez opcji faktury nie pokazuje bloku ani wartości z ukrytych pól faktury", async () => {
    const user = userEvent.setup()
    await goToAddress(user)
    await fillAddress(user)
    await checkInvoice(user, "123-456-32-18")
    await user.click(screen.getByRole("checkbox", { name: SAME_LABEL }))
    await fillInvoiceAddress(user, "30001")
    await user.click(screen.getByRole("checkbox", { name: INVOICE_CHECKBOX }))

    await user.click(screen.getByRole("button", { name: "Dalej" }))

    expect(await screen.findByRole("heading", { name: "Podsumowanie" })).toBeInTheDocument()
    expect(screen.queryByRole("region", { name: "Faktura" })).not.toBeInTheDocument()
    const pageText = document.body.textContent
    for (const hidden of ["Acme", "1234563218", "123-456-32-18", "Firmowa 5", "lok. 9", "Kraków"]) {
      expect(pageText).not.toContain(hidden)
    }
  })
})
