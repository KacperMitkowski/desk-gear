import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import type { Cart, CartItemView } from "@/features/cart/types"
import { toMoney } from "@/lib/money/types"

import { CheckoutSummary } from "./checkout-summary"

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

function renderSummary(handlers: { onEditContact?: () => void; onEditAddress?: () => void } = {}) {
  return render(
    <CheckoutSummary
      cart={cart}
      email="jan@example.com"
      address={address}
      onEditContact={handlers.onEditContact ?? vi.fn()}
      onEditAddress={handlers.onEditAddress ?? vi.fn()}
    />,
  )
}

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
    render(
      <CheckoutSummary
        cart={cart}
        email="jan@example.com"
        address={{ ...address, line2: undefined }}
        onEditContact={vi.fn()}
        onEditAddress={vi.fn()}
      />,
    )

    const addressBlock = screen.getByText("Jan Kowalski").closest("address")!
    expect(within(addressBlock).getAllByText(/./)).toHaveLength(4)
  })
})
