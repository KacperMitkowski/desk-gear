import { screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import type { Cart, CartItemView } from "@/features/cart/types"
import { messagesEn } from "@/i18n/messages"
import { toMoney } from "@/lib/money/types"
import { renderWithIntl } from "@/tests/intl"

import { CheckoutSummary, type CheckoutInvoice } from "./checkout-summary"

// Domyślny normalizator zamienia twardą spację na zwykłą; R1 wymaga U+00A0, więc tekst czytamy bez normalizacji.
const exact = (text: string) => text

function makeItem(overrides: Partial<CartItemView>): CartItemView {
  return {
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
    ...overrides,
  }
}

const cart: Cart = {
  id: "cart-1",
  items: [
    makeItem({}),
    makeItem({
      id: "item-2",
      productName: "Mysz Beta",
      attributes: { categoryType: "mouse", connectivity: "wired", dpi: "800", color: "czarny" },
      quantity: 1,
      unitPrice: toMoney("99.50"),
      lineTotal: toMoney("99.50"),
    }),
  ],
  itemCount: 3,
  total: toMoney("397.50"),
}

const address = {
  fullName: "Jan Kowalski",
  line1: "Prosta 1",
  line2: "m. 4",
  city: "Warszawa",
  postalCode: "00-950",
}

const invoice: CheckoutInvoice = {
  companyName: "Acme Sp. z o.o.",
  vatId: "1234563218",
  line1: "Firmowa 5",
  line2: "lok. 7",
  postalCode: "30-001",
  city: "Kraków",
}

function renderSummary(
  handlers: {
    onEditContact?: () => void
    onEditAddress?: () => void
    onEditInvoice?: () => void
  } = {},
  invoiceData: CheckoutInvoice | null = null,
  options?: Parameters<typeof renderWithIntl>[1],
) {
  return renderWithIntl(
    <CheckoutSummary
      cart={cart}
      email="jan@example.com"
      address={address}
      invoice={invoiceData}
      onEditContact={handlers.onEditContact ?? vi.fn()}
      onEditAddress={handlers.onEditAddress ?? vi.fn()}
      onEditInvoice={handlers.onEditInvoice ?? vi.fn()}
    />,
    options,
  )
}

describe("CheckoutSummary: język", () => {
  it("w języku en z komunikatem EN pokazuje etykiety, atrybuty i bloki po angielsku", () => {
    renderSummary({}, invoice, { locale: "en", messages: messagesEn })

    expect(screen.getByText("Products")).toBeInTheDocument()
    expect(screen.getByText("Layout: TKL · Switch: Brown · Colour: czarny")).toBeInTheDocument()
    expect(screen.getByText("Products subtotal")).toBeInTheDocument()
    expect(screen.getByText("2 × PLN\u00a0149.00", { normalizer: exact })).toBeInTheDocument()
    expect(screen.getByText("PLN\u00a0298.00", { normalizer: exact })).toBeInTheDocument()
    expect(screen.getByText("Courier: PLN\u00a00.00", { normalizer: exact })).toBeInTheDocument()
    expect(screen.getAllByText("PLN\u00a0397.50", { normalizer: exact })).toHaveLength(2)
    expect(screen.getByRole("region", { name: "Delivery address" })).toBeInTheDocument()
    expect(screen.getByRole("region", { name: "Invoice" })).toBeInTheDocument()
    expect(screen.getByText("VAT ID (NIP): 1234563218")).toBeInTheDocument()
    expect(screen.getAllByRole("button", { name: "Change" })).toHaveLength(3)
  })
})

describe("CheckoutSummary: pozycje koszyka", () => {
  it("pokazuje nazwę, atrybuty, ilość z ceną jednostkową i wartość pozycji", () => {
    renderSummary()

    const [first, second] = screen.getAllByRole("listitem") as [HTMLElement, HTMLElement]
    expect(within(first).getByText("Klawiatura Alfa")).toBeInTheDocument()
    expect(
      within(first).getByText("Układ: TKL · Przełącznik: Brown · Kolor: czarny"),
    ).toBeInTheDocument()
    expect(within(first).getByText("2 × 149,00 zł")).toBeInTheDocument()
    expect(within(first).getByText("298,00 zł")).toBeInTheDocument()
    expect(within(second).getByText("Mysz Beta")).toBeInTheDocument()
    expect(within(second).getByText("1 × 99,50 zł")).toBeInTheDocument()
    expect(within(second).getByText("99,50 zł")).toBeInTheDocument()
  })
})

describe("CheckoutSummary: kwoty", () => {
  it("pokazuje wartość produktów, „Kurier: 0,00 zł” i razem", () => {
    renderSummary()

    expect(screen.getByText("Wartość produktów").nextElementSibling).toHaveTextContent("397,50 zł")
    expect(screen.getByText("Kurier: 0,00 zł")).toBeInTheDocument()
    expect(screen.getByText("Razem").nextElementSibling).toHaveTextContent("397,50 zł")
  })
})

describe("CheckoutSummary: wpisane dane", () => {
  it("pokazuje e-mail i adres z krajem „Polska”, każdy blok z przyciskiem „Zmień”", async () => {
    const user = userEvent.setup()
    const onEditContact = vi.fn()
    const onEditAddress = vi.fn()
    renderSummary({ onEditContact, onEditAddress })

    expect(screen.getByText("jan@example.com")).toBeInTheDocument()
    const addressBlock = screen.getByText("Jan Kowalski").closest("address")!
    expect(within(addressBlock).getByText("Prosta 1")).toBeInTheDocument()
    expect(within(addressBlock).getByText("m. 4")).toBeInTheDocument()
    expect(within(addressBlock).getByText("00-950 Warszawa")).toBeInTheDocument()
    expect(within(addressBlock).getByText("Polska")).toBeInTheDocument()

    const [editContact, editAddress] = screen.getAllByRole("button", { name: "Zmień" }) as [
      HTMLElement,
      HTMLElement,
    ]
    await user.click(editContact)
    expect(onEditContact).toHaveBeenCalledTimes(1)
    expect(onEditAddress).not.toHaveBeenCalled()
    await user.click(editAddress)
    expect(onEditAddress).toHaveBeenCalledTimes(1)
  })

  it("pomija drugą linię adresu, gdy jest pusta", () => {
    renderWithIntl(
      <CheckoutSummary
        cart={cart}
        email="jan@example.com"
        address={{ ...address, line2: undefined }}
        invoice={null}
        onEditContact={vi.fn()}
        onEditAddress={vi.fn()}
        onEditInvoice={vi.fn()}
      />,
    )

    const addressBlock = screen.getByText("Jan Kowalski").closest("address")!
    expect(within(addressBlock).getAllByText(/./)).toHaveLength(4)
  })
})

describe("CheckoutSummary: blok „Faktura”", () => {
  it("pokazuje pod adresem dostawy blok „Faktura” z linijkami w kolejności i krajem „Polska” na końcu", () => {
    renderSummary({}, invoice)

    const block = screen.getByRole("region", { name: "Faktura" })
    expect(
      screen.getByRole("region", { name: "Adres dostawy" }).compareDocumentPosition(block) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    const lines = Array.from(block.querySelectorAll("address p")).map((line) => line.textContent)
    expect(lines).toEqual([
      "Acme Sp. z o.o.",
      "NIP: 1234563218",
      "Firmowa 5",
      "lok. 7",
      "30-001 Kraków",
      "Polska",
    ])
  })

  it("pomija drugą linię adresu faktury, gdy jej nie ma", () => {
    renderSummary({}, { ...invoice, line2: undefined })

    const block = screen.getByRole("region", { name: "Faktura" })
    expect(within(block).queryByText("lok. 7")).not.toBeInTheDocument()
    expect(block.querySelectorAll("address p")).toHaveLength(5)
  })

  it("wywołuje obsługę „Zmień” bloku „Faktura” bez ruszania pozostałych", async () => {
    const user = userEvent.setup()
    const onEditContact = vi.fn()
    const onEditAddress = vi.fn()
    const onEditInvoice = vi.fn()
    renderSummary({ onEditContact, onEditAddress, onEditInvoice }, invoice)

    await user.click(
      within(screen.getByRole("region", { name: "Faktura" })).getByRole("button", {
        name: "Zmień",
      }),
    )

    expect(onEditInvoice).toHaveBeenCalledTimes(1)
    expect(onEditContact).not.toHaveBeenCalled()
    expect(onEditAddress).not.toHaveBeenCalled()
  })

  it("nie pokazuje bloku „Faktura” bez danych faktury", () => {
    renderSummary()

    expect(screen.queryByRole("region", { name: "Faktura" })).not.toBeInTheDocument()
  })
})
