import { render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

// Kontekst i serwis koszyka to granica z cookies i bazą; wiersz pozycji testowany osobno (cart-item-row.test.tsx).
vi.mock("@/features/cart/context", () => ({ getCartContext: vi.fn() }))
vi.mock("@/features/cart/services/cart.service", () => ({ getCart: vi.fn() }))
vi.mock("@/features/cart/components/cart-item-row", () => ({
  CartItemRow: ({ item }: { item: { productName: string } }) => <li>{item.productName}</li>,
}))
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: unknown; children: React.ReactNode }) => (
    <a href={typeof href === "string" ? href : "#"} {...rest}>
      {children}
    </a>
  ),
}))

import * as cartService from "@/features/cart/services/cart.service"
import type { Cart, CartItemView } from "@/features/cart/types"
import { toMoney } from "@/lib/money/types"

import CartPage from "./page"

const mockGetCart = vi.mocked(cartService.getCart)

function makeItem(id: string, available: boolean): CartItemView {
  return {
    id,
    variantId: `variant-${id}`,
    sku: `SKU-${id}`,
    productName: `Produkt ${id}`,
    productSlug: `produkt-${id}`,
    image: null,
    attributes: { categoryType: "keyboard", layout: "TKL", switch: "Brown", color: "czarny" },
    quantity: 1,
    unitPrice: toMoney("100.00"),
    stock: available ? 5 : 0,
    productActive: true,
    available,
    lineTotal: toMoney("100.00"),
  }
}

async function renderWith(items: CartItemView[]) {
  const cart: Cart = {
    id: items.length ? "cart-1" : null,
    items,
    itemCount: items.filter((item) => item.available).length,
    total: toMoney(items.some((item) => item.available) ? "100.00" : "0.00"),
  }
  mockGetCart.mockResolvedValue(cart)
  render(await CartPage())
}

const UNAVAILABLE_TEXT = "Usuń z koszyka niedostępne produkty, aby przejść do kasy."

describe("CartPage: „Do kasy”", () => {
  beforeEach(() => mockGetCart.mockReset())

  it("przy pustym koszyku nie pokazuje „Do kasy”", async () => {
    await renderWith([])

    expect(screen.queryByText("Do kasy")).not.toBeInTheDocument()
  })

  it("przy wszystkich pozycjach dostępnych pokazuje link „Do kasy” na /checkout", async () => {
    await renderWith([makeItem("a", true), makeItem("b", true)])

    expect(screen.getByRole("link", { name: "Do kasy" })).toHaveAttribute("href", "/checkout")
  })

  it("przy mieszance pozycji dostępnych i niedostępnych pokazuje nieaktywny przycisk z wyjaśnieniem", async () => {
    await renderWith([makeItem("a", false), makeItem("b", true)])

    const button = screen.getByRole("button", { name: "Do kasy" })
    expect(button).toBeDisabled()
    expect(button).toHaveAccessibleDescription(UNAVAILABLE_TEXT)
    expect(screen.queryByRole("link", { name: "Do kasy" })).not.toBeInTheDocument()
  })

  it("przy samych niedostępnych pozycjach pokazuje nieaktywny przycisk z wyjaśnieniem", async () => {
    await renderWith([makeItem("a", false)])

    const button = screen.getByRole("button", { name: "Do kasy" })
    expect(button).toBeDisabled()
    expect(button).toHaveAccessibleDescription(UNAVAILABLE_TEXT)
    expect(screen.queryByRole("link", { name: "Do kasy" })).not.toBeInTheDocument()
  })
})
