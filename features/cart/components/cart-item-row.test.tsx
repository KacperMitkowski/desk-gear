import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

// next/image i next/link sprowadzamy do prostych elementów DOM (jsdom nie ma routera/optymalizacji obrazów).
vi.mock("next/image", () => ({
  default: (props: Record<string, unknown>) => {
    const imgProps = { ...props }
    delete imgProps.fill
    // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
    return <img {...imgProps} />
  },
}))
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: unknown; children: React.ReactNode }) => (
    <a href={typeof href === "string" ? href : "#"} {...rest}>
      {children}
    </a>
  ),
}))

import type { CartItemView } from "@/features/cart/types"
import { toMoney } from "@/lib/money/types"

import { CartItemRow } from "./cart-item-row"

// Intl dla pl-PL używa U+00A0 w kwotach; normalizujemy do zwykłej spacji.
const money = (text: string) => (content: string) => content.replace(/\s/g, " ") === text

function makeItem(overrides: Partial<CartItemView> = {}): CartItemView {
  return {
    id: "item-1",
    variantId: "variant-1",
    sku: "KB-001",
    productName: "Klawiatura Alfa",
    productSlug: "klawiatura-alfa",
    image: { path: "/products/alfa.jpg", alt: "Klawiatura Alfa z góry" },
    attributes: { categoryType: "keyboard", layout: "TKL", switch: "Brown", color: "czarny" },
    quantity: 2,
    unitPrice: toMoney("249.00"),
    stock: 10,
    productActive: true,
    available: true,
    lineTotal: toMoney("498.00"),
    ...overrides,
  }
}

function renderRow(item: CartItemView) {
  return render(
    <ul>
      <CartItemRow item={item} />
    </ul>,
  )
}

describe("CartItemRow", () => {
  it("pokazuje miniaturę, nazwę jako link do PDP, atrybuty, cenę, ilość, wartość pozycji i przycisk Usuń", () => {
    renderRow(makeItem())

    expect(screen.getByRole("img")).toHaveAttribute("src", "/products/alfa.jpg")
    expect(screen.getByRole("img")).toHaveAttribute("alt", "Klawiatura Alfa z góry")
    expect(screen.getByRole("link", { name: "Klawiatura Alfa" })).toHaveAttribute(
      "href",
      "/products/klawiatura-alfa",
    )
    expect(screen.getByText("Układ: TKL · Przełącznik: Brown · Kolor: czarny")).toBeInTheDocument()
    expect(screen.getByText(money("249,00 zł / szt."))).toBeInTheDocument()
    expect(screen.getByText("2 szt.")).toBeInTheDocument()
    expect(screen.getByText(money("498,00 zł"))).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /Usuń/ })).toBeEnabled()
    expect(screen.queryByText("Niedostępny")).not.toBeInTheDocument()
    expect(screen.queryByText(/Dostępne tylko/)).not.toBeInTheDocument()
  })

  it("bez zdjęcia produktu pokazuje placeholder zdjęcia", () => {
    renderRow(makeItem({ image: null }))

    expect(screen.getByRole("img", { name: "Brak zdjęcia" })).toBeInTheDocument()
  })

  it("pozycja niedostępna ma oznaczenie Niedostępny i wyszarzoną wartość pozycji", () => {
    renderRow(makeItem({ available: false, stock: 0 }))

    expect(screen.getByText("Niedostępny")).toBeInTheDocument()
    expect(screen.getByText(money("498,00 zł"))).toHaveClass("text-muted-foreground")
    expect(screen.queryByText(/Dostępne tylko/)).not.toBeInTheDocument()
  })

  it("pozycja z ilością ponad stan (stan > 0) pokazuje, ile sztuk jest dostępnych", () => {
    renderRow(makeItem({ quantity: 5, stock: 3, lineTotal: toMoney("1245.00") }))

    expect(screen.getByText("Dostępne tylko 3 szt.")).toBeInTheDocument()
    expect(screen.queryByText("Niedostępny")).not.toBeInTheDocument()
  })
})
