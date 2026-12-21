import { screen, within } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { renderWithIntl } from "@/tests/intl"

import { toMoney } from "@/lib/money/types"

import type { OrderItemView } from "../types"
import { OrderItems } from "./order-items"

const ITEMS: OrderItemView[] = [
  {
    id: "item-1",
    productName: "Klawiatura Pro",
    attributes: { categoryType: "keyboard", layout: "ANSI", wireless: true },
    quantity: 2,
    unitPrice: toMoney("249.00"),
  },
  {
    id: "item-2",
    productName: "Podkładka",
    attributes: {},
    quantity: 1,
    unitPrice: toMoney("59.90"),
  },
]

describe("OrderItems", () => {
  it("w „pl” pokazuje nagłówek, nazwę, atrybuty wariantu, ilość i cenę jednostkową po polsku", () => {
    renderWithIntl(<OrderItems items={ITEMS} />)

    expect(screen.getByRole("heading", { name: "Zamówione produkty" })).toBeInTheDocument()
    const rows = screen.getAllByRole("listitem")
    expect(rows).toHaveLength(2)

    const first = within(rows[0]!)
    expect(first.getByText("Klawiatura Pro")).toBeInTheDocument()
    expect(first.getByText("Układ: ANSI · wireless: Tak")).toBeInTheDocument()
    expect(first.getByText("Ilość: 2")).toBeInTheDocument()
    expect(first.getByText(/^249,00\szł \/ szt\.$/)).toBeInTheDocument()

    // Pozycja bez atrybutów nie ma wiersza atrybutów.
    expect(
      within(rows[1]!)
        .getAllByText(/./)
        .map((node) => node.textContent),
    ).toEqual(["Podkładka", "Ilość: 1", expect.stringMatching(/^59,90\szł \/ szt\.$/)])
  })

  it("w „en” z komunikatem EN tłumaczy nagłówek, ilość, cenę i atrybuty wariantu, a wartości z bazy zostają bez zmian", () => {
    renderWithIntl(<OrderItems items={ITEMS.slice(0, 1)} />, {
      locale: "en",
      messages: {
        orders: {
          details: {
            items: {
              title: "Ordered products",
              quantity: "Quantity: {quantity}",
              unitPrice: "{price} each",
            },
          },
        },
        cart: { attributes: { yes: "Yes", no: "No", labels: { layout: "Layout" } } },
      },
    })

    expect(screen.getByRole("heading", { name: "Ordered products" })).toBeInTheDocument()
    expect(screen.getByText("Quantity: 2")).toBeInTheDocument()
    expect(screen.getByText(/^PLN\s249\.00 each$/)).toBeInTheDocument()
    // Etykieta i wartość logiczna idą w języku żądania; „ANSI” pochodzi z bazy i zostaje bez zmian.
    expect(screen.getByText("Layout: ANSI · wireless: Yes")).toBeInTheDocument()
  })

  it("w „pl”, jak w panelu admina, pokazuje polskie etykiety atrybutów i „Tak”/„Nie”", () => {
    renderWithIntl(
      <OrderItems
        items={[
          {
            id: "item-3",
            productName: "Mysz",
            attributes: { categoryType: "mouse", color: "czarny", wireless: false },
            quantity: 1,
            unitPrice: toMoney("99.00"),
          },
        ]}
      />,
    )

    expect(screen.getByText("Kolor: czarny · wireless: Nie")).toBeInTheDocument()
  })

  it("atrybut bez etykiety w tłumaczeniach pokazuje się pod własną nazwą klucza, bez błędu w konsoli", () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {})
    try {
      renderWithIntl(<OrderItems items={ITEMS.slice(0, 1)} />, {
        locale: "en",
        messages: {
          orders: {
            details: {
              items: {
                title: "Ordered products",
                quantity: "Quantity: {quantity}",
                unitPrice: "{price} each",
              },
            },
          },
          cart: { attributes: { yes: "Yes", no: "No", labels: {} } },
        },
      })

      expect(screen.getByText("layout: ANSI · wireless: Yes")).toBeInTheDocument()
      expect(consoleError).not.toHaveBeenCalled()
    } finally {
      consoleError.mockRestore()
    }
  })
})
